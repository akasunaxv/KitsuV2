const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp, writeFile, access, rm, readFile } = require('node:fs/promises');
const { setTimeout: sleep } = require('node:timers/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { prepare } = require('../src/classic.cjs');
async function until(check) {
  const end = Date.now() + 5000;
  while (Date.now() < end) {
    if (await check()) return;
    await sleep(20);
  }
  throw Error('Comparaison non terminée');
}
test('Un échec n’empêche pas le moteur de démarrer et peut être repris à empreinte identique', async t => {
  const root = await mkdtemp(join(tmpdir(), 'kitsu-retry-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const files = { 'clock-test.js': 'test' };
  const entry = join(root, 'resumer-patch.mjs');
  const called = join(root, 'called'), done = join(root, 'done');
  const present = async file => access(file).then(() => true, () => false);
  await writeFile(entry, 'import{writeFileSync}from"node:fs";writeFileSync(' + JSON.stringify(called) + ',"");process.exit(1);');
  const version = await prepare(root, root, files);
  const pending = join(root, 'engine', version, 'patch-pending.txt');
  assert.equal(await readFile(join(root, 'engine', 'current.txt'), 'utf8'), version);
  await until(() => present(called));
  assert.equal(await present(pending), true);
  await writeFile(entry, 'import{writeFileSync}from"node:fs";writeFileSync(' + JSON.stringify(done) + ',"");');
  assert.equal(await prepare(root, root, files), version);
  await until(async () => await present(done) && !(await present(pending)));
});
