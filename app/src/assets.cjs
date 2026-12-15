const { readFile, mkdir, writeFile, rename } = require("node:fs/promises");
const { join } = require("node:path");
const { createHash } = require("node:crypto");
const pins = require("./pins.json");
async function load(dir, get) {
  await mkdir(dir, { recursive: true });
  return Object.fromEntries(
    await Promise.all(
      Object.entries(pins).map(async ([name, hash]) => {
        const path = join(dir, name);
        const valid = (data) =>
          data && createHash("sha256").update(data).digest("hex") === hash;
        let data = await readFile(path).catch(() => null);
        if (!valid(data)) {
          const response = await get("https://kitsu.games/assets/" + name, {
            credentials: "omit",
            redirect: "error",
            signal: AbortSignal.timeout(30000),
          });
          if (!response.ok)
            throw Error("Moteur indisponible · HTTP " + response.status);
          data = Buffer.from(await response.arrayBuffer());
          if (!valid(data))
            throw Error(
              "Version du moteur inconnue. Vérifie les mises à jour.",
            );
          await writeFile(path + ".tmp", data);
          await rename(path + ".tmp", path);
        }
        return [name, data.toString()];
      }),
    ),
  );
}
module.exports = { load };
