import { loadEngine } from './lib/charger.mjs';
import { SAVE, ecrire, log } from './lib/commun.mjs';
import { analyserArene } from './lib/arene.mjs';

log('Aperçu de confrontation Arène : évaluation des cartes de ta collection');
const resultat = analyserArene(await loadEngine(), SAVE);
ecrire('arene.json', resultat);
log(`${resultat.cartes} cartes, ${resultat.trios} trios indicatifs évalués. Meilleur trio : ${resultat.ranking[0]?.noms.join(' / ') || '-'}`);
