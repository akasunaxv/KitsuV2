const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const { join } = require("node:path");
const { seed } = require("../src/classic.cjs");
test("La première copie conserve la sauvegarde du coach aux imports suivants", async (t) => {
  const dir = await fs.mkdtemp(join(require("node:os").tmpdir(), "kv2-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const first = { owned: { 1: 1 }, lv: { 1: 99 } };
  assert.equal(await seed(dir, {}), undefined);
  assert.equal(await seed(dir, first), true);
  assert.equal(await seed(dir, { owned: { 2: 1 }, lv: { 2: 99 } }), false);
  assert.deepEqual(
    JSON.parse(await fs.readFile(join(dir, "data", "sauvegarde.json"), "utf8")),
    first,
  );
});

test('Un import manuel actualise la collection du moteur, préserve la précédente et refuse un inventaire filtré',async t=>{
 const dir=await fs.mkdtemp(join(require('node:os').tmpdir(),'kv-import-'));
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const {importCollection}=require('../src/classic.cjs'),first={owned:{1:1},lv:{1:5}},next={owned:{2:2},lv:{2:99},gear:{items:[]}};
 await seed(dir,first);await importCollection(dir,next);
 const read=async n=>JSON.parse(await fs.readFile(join(dir,'data',n),'utf8'));
 assert.deepEqual(await read('sauvegarde.json'),next);assert.deepEqual(await read('sauvegarde.precedente.json'),first);
 await assert.rejects(importCollection(dir,{cards:[1],modules:[]}),/complète/);assert.deepEqual(await read('sauvegarde.json'),next);
});
