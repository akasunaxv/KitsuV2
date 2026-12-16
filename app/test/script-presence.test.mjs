import test from 'node:test';
import assert from 'node:assert/strict';
import { createScriptPresence } from '../../moteur/lib/script-presence.mjs';

test('la version active la plus récente prévaut sur les anciennes copies encore ouvertes', () => {
  const presence = createScriptPresence();
  presence.record('6.10.3', 10_000);
  presence.record('6.10.4', 10_100);
  presence.record('6.10.3', 10_200);

  assert.deepEqual(presence.current(10_300), { v: '6.10.4', t: 10_100 });
});

test('une version plus récente expirée ne masque pas une ancienne version toujours active', () => {
  const presence = createScriptPresence(150_000);
  presence.record('6.10.3', 10_000);
  presence.record('6.10.4', 10_100);
  presence.record('6.10.3', 10_200);

  assert.deepEqual(presence.current(160_101), { v: '6.10.3', t: 10_200 });
  assert.equal(presence.current(160_200), null);
});

test('les versions invalides et horodatages incohérents sont ignorés', () => {
  const presence = createScriptPresence();
  assert.equal(presence.record('6.10.x', 10_000), false);
  assert.equal(presence.record('6.10.4', Number.NaN), false);
  assert.equal(presence.current(10_000), null);
});
