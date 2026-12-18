const fs = require("node:fs/promises");
const path = require("node:path");
const { createHash } = require("node:crypto");
const pins = require("./pins.json");

const ROOT = "https://kitsu.games";
const MAX_FILES = 120;
const MAX_TOTAL = 50 * 1024 * 1024;
const MAX_FILE = 16 * 1024 * 1024;
const { setTimeout: sleep } = require("node:timers/promises");

function fingerprint(files) {
  const hash = createHash("sha256");
  for (const [name, code] of Object.entries(files).sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    hash.update(name);
    hash.update("\0");
    hash.update(code);
    hash.update("\0");
  }
  return hash.digest("hex").slice(0, 16);
}

function assetUrl(value, base = ROOT + "/") {
  let url;
  try {
    url = new URL(value, base);
  } catch {
    return null;
  }
  if (
    url.origin !== ROOT ||
    !url.pathname.startsWith("/assets/") ||
    !url.pathname.endsWith(".js")
  )
    return null;
  url.hash = "";
  return url;
}

function entryAssets(html) {
  const found = new Map();
  for (const match of html.matchAll(
    /(?:src|href)\s*=\s*["']([^"']+\.js(?:\?[^"']*)?)["']/gi,
  )) {
    const url = assetUrl(match[1]);
    if (url) found.set(url.href, url);
  }
  return [...found.values()];
}

function importedAssets(code, base) {
  const found = new Map();
  const pattern =
    /(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)[\"'\`]([^\"'\`]+\.js(?:\?[^\"'\`]*)?)[\"'\`]/g;
  for (const match of code.matchAll(pattern)) {
    const url = assetUrl(match[1], base);
    if (url) found.set(url.href, url);
  }
  return [...found.values()];
}

async function request(get, url, deadline) {
  let last;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      deadline.throwIfAborted();
      const response = await get(url, {
        credentials: "omit",
        redirect: "error",
        cache: "no-store",
        headers: {
          "User-Agent": "KitsuV2-engine-updater",
          "Cache-Control": "no-cache",
          Pragma: "no-cache",
        },
        signal: AbortSignal.any([deadline, AbortSignal.timeout(15000)]),
      });
      if (response.status === 404)
        throw Object.assign(Error("Fichier absent · " + url), {
          permanent: true,
        });
      if (!response.ok)
        throw Error("HTTP " + response.status + " · " + url);
      const code = await response.text();
      if (!code || code.length > MAX_FILE)
        throw Error("Fichier vide ou trop volumineux · " + url);
      return code;
    } catch (error) {
      last = error;
      if (deadline.aborted || error.permanent || attempt === 3) break;
      try {
        await sleep(attempt * 900, undefined, { signal: deadline });
      } catch {
        break;
      }
    }
  }
  throw last || Error("Téléchargement impossible · " + url);
}

function isGameEngine(code) {
  return (
    code.length > 200000 &&
    /\bsetupBattle\b/.test(code) &&
    /\bALL_WORLDS\b/.test(code) &&
    /\benemyAct\b/.test(code)
  );
}

async function readCache(dir) {
  try {
    const pointer = JSON.parse(
      await fs.readFile(path.join(dir, "manifest.json"), "utf8"),
    );
    for (const version of new Set([pointer?.version, pointer?.previousVersion])) {
      const files = await readVersion(dir, version);
      if (files) return files;
    }
  } catch { /* Missing or incomplete pointer. */ }
  return null;
}

async function readVersion(dir, version) {
  if (typeof version !== "string" || !/^[a-f0-9]{16}$/.test(version)) return null;
  try {
    const pointer = { version };
    const versionDir = path.join(dir, "versions", pointer.version);
    const manifest = JSON.parse(
      await fs.readFile(path.join(versionDir, "manifest.json"), "utf8"),
    );
    if (
      manifest.version !== pointer.version ||
      !Array.isArray(manifest.files) ||
      !manifest.files.includes(manifest.dom)
    )
      return null;
    const files = {};
    for (const name of manifest.files) {
      if (
        typeof name !== "string" ||
        path.basename(name) !== name ||
        !name.endsWith(".js")
      )
        return null;
      files[name] = await fs.readFile(
        path.join(versionDir, "assets", name),
        "utf8",
      );
    }
    if (fingerprint(files) !== manifest.version || !isGameEngine(files[manifest.dom])) return null;
    Object.defineProperty(files, "__dom", { value: manifest.dom });
    return files;
  } catch {
    return null;
  }
}

async function writeCache(dir, files, version, dom, entries) {
  let previousVersion = null;
  try {
    const pointer = JSON.parse(await fs.readFile(path.join(dir, "manifest.json"), "utf8"));
    for (const candidate of [pointer?.version, pointer?.previousVersion]) {
      if (candidate !== version && await readVersion(dir, candidate)) {
        previousVersion = candidate;
        break;
      }
    }
  } catch {}
  const versionDir = path.join(dir, "versions", version);
  const assets = path.join(versionDir, "assets");
  await fs.mkdir(assets, { recursive: true });
  for (const [name, code] of Object.entries(files)) {
    const target = path.join(assets, name);
    let old = null;
    try {
      old = await fs.readFile(target, "utf8");
    } catch {}
    if (old === code) continue;
    const temporary = target + ".tmp";
    await fs.writeFile(temporary, code);
    await fs.rename(temporary, target);
  }
  const manifest = {
    version,
    dom,
    files: Object.keys(files).sort(),
    entries,
    source: "https://kitsu.games",
    checkedAt: new Date().toISOString(),
  };
  const versionManifest = path.join(versionDir, "manifest.json");
  await fs.writeFile(versionManifest + ".tmp", JSON.stringify(manifest, null, 2));
  await fs.rename(versionManifest + ".tmp", versionManifest);

  // The root pointer changes only after every asset and the manifest are valid.
  const pointer = path.join(dir, "manifest.json");
  await fs.writeFile(pointer + ".tmp", JSON.stringify({ version, previousVersion }));
  await fs.rename(pointer + ".tmp", pointer);

  // Keep the new and immediately previous validated builds for rollback.
  const versionsDir = path.join(dir, "versions");
  for (const name of await fs.readdir(versionsDir)) {
    if (/^[a-f0-9]{16}$/.test(name) && name !== version && name !== previousVersion)
      await fs.rm(path.join(versionsDir, name), { recursive: true, force: true });
  }
  return files;
}

async function loadPinned(dir, get, deadline) {
  await fs.mkdir(dir, { recursive: true });
  return Object.fromEntries(
    await Promise.all(
      Object.entries(pins).map(async ([name, expected]) => {
        const target = path.join(dir, name);
        const valid = (data) =>
          data &&
          createHash("sha256").update(data).digest("hex") === expected;
        let data = await fs.readFile(target).catch(() => null);
        if (!valid(data)) {
          const response = await get(ROOT + "/assets/" + name, {
            credentials: "omit",
            redirect: "error",
            signal: AbortSignal.any([deadline, AbortSignal.timeout(15000)]),
          });
          if (!response.ok)
            throw Error("Moteur indisponible · HTTP " + response.status);
          data = Buffer.from(await response.arrayBuffer());
          if (!valid(data))
            throw Error("Empreinte du moteur historique invalide.");
          const temporary = target + ".tmp";
          await fs.writeFile(temporary, data);
          await fs.rename(temporary, target);
        }
        return [name, data.toString()];
      }),
    ),
  );
}

async function load(dir, get, { refreshMs = 30000, pinnedMs = 12000 } = {}) {
  const deadline = AbortSignal.timeout(refreshMs);
  await fs.mkdir(dir, { recursive: true });
  try {
    const html = await request(get, ROOT + "/", deadline);
    const entries = entryAssets(html);
    if (!entries.length)
      throw Error("Aucun fichier JavaScript Kitsu détecté.");

    const queue = [...entries];
    const seen = new Set();
    const files = {};
    let total = 0;
    while (queue.length) {
      const url = queue.shift();
      if (seen.has(url.href)) continue;
      seen.add(url.href);
      if (seen.size > MAX_FILES)
        throw Error("Trop de fichiers moteur · mise à jour refusée.");

      const code = await request(get, url.href, deadline);
      const name = path.posix.basename(url.pathname);
      if (files[name] && files[name] !== code)
        throw Error("Collision de noms dans les fichiers du moteur.");
      files[name] = code;
      total += Buffer.byteLength(code);
      if (total > MAX_TOTAL)
        throw Error("Moteur trop volumineux · mise à jour refusée.");
      queue.push(...importedAssets(code, url.href));
    }

    const engineEntry = entries.find((url) =>
      isGameEngine(files[path.posix.basename(url.pathname)] || ""),
    );
    if (!engineEntry)
      throw Error(
        "Le nouveau moteur Kitsu n'a pas passé les contrôles de compatibilité. L'ancienne version est conservée.",
      );

    const dom = path.posix.basename(engineEntry.pathname);
    const alias =
      "clock-kitsu-engine-" +
      createHash("sha256").update(files[dom]).digest("hex").slice(0, 8) +
      ".js";
    if (files[alias] && files[alias] !== files[dom])
      throw Error("Alias du moteur déjà utilisé.");
    files[alias] = files[dom];

    deadline.throwIfAborted();
    const version = fingerprint(files);
    await writeCache(
      dir,
      files,
      version,
      dom,
      entries.map((url) => path.posix.basename(url.pathname)),
    );
    Object.defineProperty(files, "__dom", { value: dom });
    return files;
  } catch (error) {
    const markStale = (files) => {
      Object.defineProperties(files, {
        __stale: { value: true },
        __staleReason: { value: String(error.message || error) },
      });
      return files;
    };
    const cached = await readCache(dir);
    if (cached) return markStale(cached);
    try {
      return markStale(await loadPinned(dir, get, AbortSignal.timeout(pinnedMs)));
    } catch {
      throw error;
    }
  }
}

module.exports = { load, fingerprint, readCache };
