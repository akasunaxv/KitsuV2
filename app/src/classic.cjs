const { join, basename } = require("node:path");
const { mkdir, writeFile, readFile, rename, rm } = require("node:fs/promises");
const { spawn } = require("node:child_process");
const { fingerprint } = require("./assets.cjs");

async function prepare(root, data, files) {
  const dom =
    typeof files.__dom === "string" && files[files.__dom]
      ? files.__dom
      : Object.keys(files).find((name) => name.startsWith("clock-"));
  if (!dom || typeof files[dom] !== "string")
    throw Error("Moteur Kitsu incomplet : module de combat introuvable.");
  const version = fingerprint(files);
  const engineRoot = join(data, "engine");
  const dir = join(engineRoot, version);
  await mkdir(join(dir, "assets"), { recursive: true });
  await mkdir(join(data, "data"), { recursive: true });
  for (const [name, source] of Object.entries(files)) {
    if (basename(name) !== name || !name.endsWith(".js"))
      throw Error("Nom de fichier moteur invalide.");
    await writeFile(join(dir, "assets", name), source);
  }
  await writeFile(join(dir, "package.json"), '{"type":"module"}');
  await writeFile(
    join(dir, "manifest.json"),
    JSON.stringify({
      version,
      dom,
      files: Object.keys(files).sort(),
      source: "https://kitsu.games",
    }),
  );

  const current = join(engineRoot, "current.txt");
  const previous = await readFile(current, "utf8").catch(() => "");
  const oldVersion = previous.trim() || null;
  const pending = join(dir, "patch-pending.txt");
  if (oldVersion !== version)
    await writeFile(pending, /^[a-f0-9]{16}$/.test(oldVersion || "") ? oldVersion : "-");
  else if (!(await readFile(pending, "utf8").catch(() => ""))) {
    // Migrate only a predecessor already recorded for this exact installed fingerprint.
    const snapshot = await readFile(join(dir, "resume.json"), "utf8").then(JSON.parse).catch(() => null);
    if (snapshot?.schema !== 2) {
      const journal = await readFile(join(data, "data", "patchs.json"), "utf8").then(JSON.parse).catch(() => []);
      const predecessor = (Array.isArray(journal) ? journal : []).find(p =>
        p.vers === version && p.de !== version && /^[a-f0-9]{16}$/.test(p.de || ""));
      await writeFile(pending, predecessor?.de || "-");
    }
  }

  await writeFile(current + ".tmp", version);
  try {
    await rename(current + ".tmp", current);
  } catch (error) {
    if (!["EEXIST", "EPERM"].includes(error.code)) throw error;
    await rm(current, { force: true });
    await rename(current + ".tmp", current);
  }
  comparePendingPatch(root, data, version, pending).catch(error =>
    console.warn("Historique du patch à réessayer : " + error.message));
  return version;
}

let patchQueue = Promise.resolve();
async function comparePendingPatch(root, data, version, pending) {
  const operation = patchQueue.then(async () => {
    const previous = await readFile(pending, "utf8").catch(error => {
      if (error.code !== "ENOENT") throw error;
      return "";
    });
    if (previous !== "-" && !/^[a-f0-9]{16}$/.test(previous)) return;
    await new Promise((resolve, reject) => {
      const patch = spawn(process.execPath, [join(root, "resumer-patch.mjs"), version,
        previous === "-" ? "" : previous], {
        cwd: root, windowsHide: true,
        env: { ...process.env, ELECTRON_RUN_AS_NODE: "1", KITSU_DATA: data },
      });
      const timer = setTimeout(() => {
        patch.kill();
        reject(Error("délai de comparaison dépassé"));
      }, 45000);
      patch.stdout.on("data", chunk => console.log(String(chunk).trim()));
      patch.stderr.on("data", chunk => console.warn(String(chunk).trim()));
      patch.once("error", error => { clearTimeout(timer); reject(error); });
      patch.once("close", code => {
        clearTimeout(timer);
        if (code === 0) resolve();
        else reject(Error("comparaison non enregistrée"));
      });
    });
    if (await readFile(pending, "utf8") === previous) await rm(pending, { force: true });
  });
  patchQueue = operation.catch(() => {});
  return operation;
}

async function startPrepared(root, data, version, appVersion, closed, save) {
  const current = (await readFile(join(data, "engine", "current.txt"), "utf8")).trim();
  if (current !== version)
    throw Error("Le moteur a changé pendant le démarrage. Réessaie.");
  await seed(data, save);
  const child = spawn(process.execPath, [join(root, "serveur.mjs")], {
    cwd: root,
    windowsHide: true,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      KITSU_DATA: data,
      KITSU_PORT: "47124",
      KITSU_APP_VERSION: appVersion,
    },
  });
  child.once("close", closed);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      child.kill();
      reject(Error("Délai du panneau dépassé"));
    }, 20000);
    child.once("error", reject);
    child.stderr.on("data", (chunk) => console.error(String(chunk)));
    child.stdout.on("data", (chunk) => {
      if (String(chunk).includes("127.0.0.1:47124")) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.once("close", () => {
      clearTimeout(timer);
      reject(Error("Panneau indisponible. Vérifie le port 47124."));
    });
  });
  return child;
}

async function start(root, data, files, appVersion, closed, save) {
  const version = await prepare(root, data, files);
  return startPrepared(root, data, version, appVersion, closed, save);
}

async function seed(data, save) {
  if (!save?.owned || !save?.lv) return;
  await mkdir(join(data, "data"), { recursive: true });
  try {
    await writeFile(
      join(data, "data", "sauvegarde.json"),
      JSON.stringify(save),
      { flag: "wx" },
    );
    return true;
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    return false;
  }
}

// Only called from the trusted Electron main frame after manual file selection.
async function importCollection(data,save){
  const valid=x=>x&&typeof x==='object'&&!Array.isArray(x);
  if(!valid(save?.owned)||!valid(save.lv)||!Object.keys(save.owned).length)throw Error('Sauvegarde complète requise.');
  const folder=join(data,'data'),file=join(folder,'sauvegarde.json'),previous=join(folder,'sauvegarde.precedente.json');
  await mkdir(folder,{recursive:true});
  // Sync writes serialize desktop imports on the main event loop; separate temp
  // name avoids racing the local engine's rename for an incoming snapshot.
  const fs=require('node:fs');
  if(fs.existsSync(file)){const bytes=fs.readFileSync(file);fs.writeFileSync(previous+'.desktop.tmp',bytes);fs.renameSync(previous+'.desktop.tmp',previous)}
  fs.writeFileSync(file+'.desktop.tmp',JSON.stringify(save),{mode:0o600});fs.renameSync(file+'.desktop.tmp',file);
  return true;
}
module.exports = { start, prepare, startPrepared, seed, importCollection };
