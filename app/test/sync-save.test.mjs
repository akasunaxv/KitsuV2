import test from "node:test";
import assert from "node:assert/strict";
import { validateSnapshot } from "../../moteur/lib/sync-save.mjs";

const good = {t: 100, owned: {1: true}, lv: {1: {l: 99}}};
test("Synchronisation : une collection valide est acceptée", () => {
  assert.deepEqual(validateSnapshot(good, {t: 90}), {ok:true});
  assert.deepEqual(validateSnapshot(good, null), {ok:true});
});
test("Synchronisation : une collection vide ou invalide est refusée", () => {
  assert.equal(validateSnapshot({...good, owned: {}}, good).reason, "empty");
  assert.equal(validateSnapshot({...good, owned: []}, good).reason, "invalid");
  assert.equal(validateSnapshot({...good, lv: null}, good).reason, "invalid");
});
test("Synchronisation : une sauvegarde plus ancienne est refusée", () => {
  assert.equal(validateSnapshot({...good, t: 99}, good).reason, "stale");
  assert.equal(validateSnapshot({...good, t: undefined}, good).reason, "timestamp");
});
