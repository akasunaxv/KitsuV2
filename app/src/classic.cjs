const { join } = require("node:path");
const { mkdir, writeFile } = require("node:fs/promises");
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
    if (join(dir, "assets", name).startsWith(join(dir, "assets") + require("node:path").sep) === false)
      throw Error("Nom de fichier moteur invalide.");
    await writeFile(join(dir, "assets", name), source);
  }
  await writeFile(join(dir, "package.json"), '{"type":"module"}');
  await writeFile(
    join(dir, "manifest.json"),
    JSON.stringify({ version: ver, dom, files: Object.keys(files).sort(), source: "https://kitsu.games" }),
  );
  const current = join(engineRoot, "current.txt");
  await writeFile(current + ".tmp", ver);
  await require("node:fs/promises").rename(current + ".tmp", current).catch(async (error) => {
    if (error.code !== "ENOENT") throw error;
    await writeFile(current, ver);
    await require("node:fs/promises").rm(current + ".tmp", { force: true });
  });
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
