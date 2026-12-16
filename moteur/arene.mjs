import { loadEngine } from './lib/charger.mjs';
import { SAVE, ecrire, log } from './lib/commun.mjs';
import { analyserArene } from './lib/arene.mjs';
import { collectionSignature } from './lib/plan.mjs';

const engine = await loadEngine();
log('Analyse Arène : meilleure équipe de ta collection');
const owned = analyserArene(engine, SAVE, [], { rosterMode: 'owned' });
log(`Collection : ${owned.cartes} cartes, ${owned.trios} trios évalués. Meilleur trio : ${owned.ranking[0]?.noms.join(' / ') || '-'}`);
log('Analyse Arène : catalogue global MR / LR-X / LR au niveau théorique');
const global = analyserArene(engine, SAVE, [], { rosterMode: 'global' });
log(`Catalogue global : ${global.cartes} cartes, ${global.trios} trios évalués. Meilleur trio : ${global.ranking[0]?.noms.join(' / ') || '-'}`);
ecrire('arene.json', {
  ...owned,
  collection: collectionSignature(SAVE),
  version: engine.version,
  global: { ...global, ranking: global.ranking },
});
