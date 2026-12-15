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
