import { loadEngine } from './lib/charger.mjs';
import { SAVE, ecrire, log } from './lib/commun.mjs';
import { analyserArene } from './lib/arene.mjs';

const request = JSON.parse(process.env.KITSU_GEAR || 'null') || {};
const rosterMode = request.roster === 'global' ? 'global' : 'owned';
log(rosterMode === 'global' ? 'Arène : catalogue global de toutes les raretés jouables' : 'Arène : évaluation de ta collection synchronisée');
const resultat = analyserArene(await loadEngine(), SAVE, [], { rosterMode, limit: request.limit });
ecrire('arene.json', resultat);
log(`${resultat.cartes} cartes, ${resultat.trios} trios indicatifs évalués. Meilleur trio : ${resultat.ranking[0]?.noms.join(' / ') || '-'}`);
