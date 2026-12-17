const { join, basename } = require("node:path");
const { mkdir, writeFile, readFile, rename, rm } = require("node:fs/promises");
const { spawn } = require("node:child_process");
const { fingerprint } = require("./assets.cjs");
async function start(root, data, files, version, closed, save) {
  const dom = Object.keys(files).find((f) => f.startsWith("clock-"));
  if (!dom || typeof files[dom] !== "string")
    throw Error("Moteur Kitsu incomplet : module de combat introuvable.");
  const ver = fingerprint(files);
  const engineRoot = join(data, "engine");
  const dir = join(engineRoot, ver);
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
    JSON.stringify({ version: ver, dom, files: Object.keys(files).sort(), source: "https://kitsu.games" }),
  );
  const current = join(engineRoot, "current.txt");
  const previous = await readFile(current, "utf8").catch(() => "");
  const oldVersion = previous.trim() || null;
  if (oldVersion !== ver) {
    await new Promise((resolve) => {
      const patch = spawn(
        process.execPath,
        [join(root, "resumer-patch.mjs"), ver, oldVersion || ""],
        {
          cwd: root,
          windowsHide: true,
          env: {
            ...process.env,
            ELECTRON_RUN_AS_NODE: "1",
            KITSU_DATA: data,
          },
        },
      );
      patch.stdout.on("data", (chunk) => console.log(String(chunk).trim()));
      patch.stderr.on("data", (chunk) => console.warn(String(chunk).trim()));
      patch.once("error", (error) => {
        console.warn("Historique du patch indisponible : " + error.message);
        resolve();
      });
      patch.once("close", (code) => {
        if (code !== 0)
          console.warn("Le moteur sera installé sans comparaison de patch.");
        resolve();
      });
    });
  }
  await writeFile(current + ".tmp", ver);
  try {
    await rename(current + ".tmp", current);
  } catch (error) {
    if (!["EEXIST", "EPERM"].includes(error.code)) throw error;
    await rm(current, { force: true });
    await rename(current + ".tmp", current);
  }
  await seed(data, save);
  const child = spawn(process.execPath, [join(root, "serveur.mjs")], {
    cwd: root,
    windowsHide: true,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      KITSU_DATA: data,
      KITSU_PORT: "47124",
      KITSU_APP_VERSION: version,
    },
  });
  child.once("close", closed);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      child.kill();
      reject(Error("Délai du panneau dépassé"));
    }, 20000);
    child.once("error", reject);
    child.stderr.on("data", (d) => console.error(String(d)));
    child.stdout.on("data", (d) => {
      if (String(d).includes("127.0.0.1:47124")) {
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
module.exports = { start };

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
  } catch (e) {
    if (e.code !== "EEXIST") throw e;
    return false;
  }
}
module.exports.seed = seed;
