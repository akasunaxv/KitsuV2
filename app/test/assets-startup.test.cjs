const { test } = require('node:test');
const { setInterval, clearInterval } = require('node:timers');
const assert = require('node:assert/strict');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { load, fingerprint } = require('../src/assets.cjs');

const html = '<script type="module" src="/assets/clock-test.js"></script>';
const body = 'setupBattle ALL_WORLDS enemyAct\n' + ' '.repeat(200001);
const response = text => ({ ok: true, text: async () => text });
const source = async url => response(url.endsWith('.js') ? body : html);
async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'kitsu-assets-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

test('A stalled body does not keep startup waiting for per-file retries', async t => {
  const dir = await fixture(t);
  const expected = fingerprint(await load(dir, source));
  const keepAlive = setInterval(() => {}, 100);
  t.after(() => clearInterval(keepAlive));
  let calls = 0;
  const stalled = async (_url, { signal }) => {
    calls++;
    return { ok: true, text: () => new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    }) };
  };
  const cached = await load(dir, stalled, { refreshMs: 40 });
  assert.equal(calls, 1);
  assert.equal(fingerprint(cached), expected);
  assert.equal(cached.__stale, true);
});

test('Incompatible game data never replaces the cached engine', async t => {
  const dir = await fixture(t);
  const expected = fingerprint(await load(dir, source));
  const invalid = await load(dir, async url => response(url.endsWith('.js') ? 'not a game engine' : html));
  assert.equal(fingerprint(invalid), expected);
  assert.equal(invalid.__stale, true);
  assert.match(invalid.__staleReason, /compatibilité/);
});
