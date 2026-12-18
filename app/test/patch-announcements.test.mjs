import test from 'node:test';
import assert from 'node:assert/strict';
import { patchArchive, readPatchAnnouncements } from '../../moteur/lib/patch-announcements.mjs';
test('Annonce du 18 décembre : 27 cartes distinctes, sans polluer les mesures moteur', () => {
  const measured = { de: 'ancien', vers: 'courant', cartesModifiees: [], date: 1 };
  const [note, item] = patchArchive([measured], []);
  assert.equal(note.cartesAnnoncees.length, 27);
  assert.equal(new Set(note.cartesAnnoncees.map(x => x[1])).size, 27);
  assert.match(note.cartesAnnoncees.find(x => x[1].includes('Kakashi'))[2], /2,2.*33 %/);
  assert.match(note.cartesAnnoncees.find(x => x[1] === 'Kirito')[2], /\+6 %.*1 PV/);
  assert.ok(note.collectifsAnnonces.length);
  assert.equal(note.cartesModifiees, undefined);
  assert.equal(item, measured);
  assert.equal(note.vu, false);
  assert.deepEqual(readPatchAnnouncements([], measured), []);
  const seen = readPatchAnnouncements([], { de: note.de, vers: note.vers });
  assert.equal(patchArchive([measured], seen)[0].vu, true);
  assert.deepEqual(readPatchAnnouncements(seen, { tout: true }), seen);
});
