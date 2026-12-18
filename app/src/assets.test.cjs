const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { load, fingerprint, readCache } = require("./assets.cjs");

const ROOT = "https://kitsu.games";
const ENGINE_NAME = "clock-test1234.js";
const RUNTIME_NAME = "rolldown-runtime-test.js";
const makeEngine = (revision) =>
  'import { runtime } from "./' +
  RUNTIME_NAME +
  '"; export const setupBattle = 1; export const ALL_WORLDS = []; export const enemyAct = 1; // revision ' +
  revision +
  " " +
  "x".repeat(205000);
const response = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  text: async () => body,
});

function source(engine, runtime = "export const runtime = 1;") {
  return async (url) => {
    if (url === ROOT + "/")
      return response(
        '<script type="module" src="/assets/' +
          ENGINE_NAME +
          '"></script>',
      );
    if (url === ROOT + "/assets/" + ENGINE_NAME) return response(engine);
    if (url === ROOT + "/assets/" + RUNTIME_NAME) return response(runtime);
    return response("missing", 404);
  };
}

test("discovers the engine and recursively downloads its JavaScript imports", async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "kitsuv2-engine-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const files = await load(dir, source(makeEngine("one")));
  assert.equal(files.__stale, undefined);
  assert.equal(files.__dom, ENGINE_NAME);
  assert.ok(files[ENGINE_NAME]);
  assert.ok(files[RUNTIME_NAME]);
  const alias = Object.keys(files).find((name) => name.startsWith("clock-kitsu-engine-"));
  assert.ok(alias);
  assert.equal(files[alias], files[ENGINE_NAME]);
  assert.equal(fingerprint(files).length, 16);
  assert.deepEqual(await readCache(dir), files);
});

test("keeps the real game entry name when creating the worker clock alias", async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "kitsuv2-engine-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const entry = "app-game-entry.js";
  const engine = makeEngine("alias");
  const get = async (url) => {
    if (url === ROOT + "/")
      return response('<script type="module" src="/assets/' + entry + '"></script>');
    if (url === ROOT + "/assets/" + entry) return response(engine);
    if (url === ROOT + "/assets/" + RUNTIME_NAME)
      return response("export const runtime = 1;");
    return response("missing", 404);
  };
  const files = await load(dir, get);
  const alias = Object.keys(files).find((name) => name.startsWith("clock-"));
  assert.equal(files.__dom, entry);
  assert.equal(files[entry], engine);
  assert.equal(files[alias], engine);
  assert.equal((await readCache(dir)).__dom, entry);
});

test("detects changed game assets even when their filenames stay the same", async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "kitsuv2-engine-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const first = await load(dir, source(makeEngine("one")));
  const firstVersion = fingerprint(first);
  const second = await load(dir, source(makeEngine("two"), "export const runtime = 2;"));
  assert.notEqual(firstVersion, fingerprint(second));
  await fs.access(path.join(dir, "versions", firstVersion, "manifest.json"));
  assert.equal((await readCache(dir))[RUNTIME_NAME], "export const runtime = 2;");
});

test("keeps the last verified engine when Kitsu is temporarily unavailable", async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "kitsuv2-engine-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const verified = await load(dir, source(makeEngine("verified")));
  const offline = async () => response("unavailable", 404);
  const fallback = await load(dir, offline);
  assert.deepEqual(fallback, verified);
  assert.equal(fallback.__stale, true);
});

test("refuses an incompatible update and preserves the verified cache", async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "kitsuv2-engine-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const verified = await load(dir, source(makeEngine("verified")));
  const incompatible = source("export const setupBattle = 1; // incomplete");
  const fallback = await load(dir, incompatible);
  assert.deepEqual(fallback, verified);
  assert.equal(fallback.__stale, true);
});

test("fingerprints are independent of object insertion order", () => {
  assert.equal(
    fingerprint({ "b.js": "b", "a.js": "a" }),
    fingerprint({ "a.js": "a", "b.js": "b" }),
  );
});

test("same-version refresh preserves rollback and offline recovery verifies both engines", async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "kitsuv2-restore-"));
  t.after(() => fs.rm(dir, {recursive:true,force:true}));
  const first = await load(dir,source(makeEngine("first")));
  const next = await load(dir,source(makeEngine("next")));
  await load(dir,source(makeEngine("next")));
  const asset = files => path.join(dir,"versions",fingerprint(files),"assets",ENGINE_NAME);
  await fs.writeFile(asset(next),"incomplete");
  const fallback = await load(dir, async()=>response("offline",404));
  assert.equal(fallback.__stale,true);
  assert.equal(fingerprint(fallback),fingerprint(first));
  await fs.writeFile(asset(first),"broken");
  assert.equal(await readCache(dir),null);
});
test("an invalid engine is never promoted to rollback", async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),"kitsuv2-preserve-"));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const first=await load(dir,source(makeEngine("one")));
  const second=await load(dir,source(makeEngine("two")));
  const corrupt=files=>fs.writeFile(path.join(dir,"versions",fingerprint(files),"assets",RUNTIME_NAME),"bad");
  await corrupt(second);
  const third=await load(dir,source(makeEngine("three")));
  await corrupt(third);
  assert.deepEqual(await readCache(dir),first);
});
