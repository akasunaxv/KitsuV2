// Raids : meilleur trio de ta collection, contre des coequipiers inconnus (3 niveaux, a 2 ou 3 joueurs).
// 5.66 (V2) : les 6 raids du jeu (--raid tous, par defaut) ou un seul (--raid mushoku-v1...). Note = moyenne sur les raids ;
// parRaid = victoires par raid, et un classement par raid (raids.<id>). Pas de limite de puissance : le jeu ne la verifie pas
// pour les raids (salon : 3 cartes et pas de carte avec sa LR-X ; createRaidCombat ne lit que niveau, etoiles, Eveil de la carte).
// --limite : appliquer quand meme la limite de puissance (si le jeu se met a la verifier).
// Chaque trio joue des raids complets avec le code du jeu et la strategie de KitsuAI (lib/raid.mjs) : Ruptures planifiees,
// Garde sur les cartes visees, Reanimation. Les meilleurs rejouent avec plus de tirages, avec le role de chaque carte.
//   node raid.mjs [--raid tous|<id>] [--niveaux actuel|99] [--min-niveau 60] [--max-cartes 16] [--tirages 8] [--finale 10] [--fils 11] [--limite]
import { loadEngine } from './lib/charger.mjs';
import { makePool } from './lib/pool.mjs';
import { arg, log, SAVE, lvOf, stOf, ecrire } from './lib/commun.mjs';
import { GROUPES, tirages, RAIDS } from './lib/raid.mjs';
import { worldCandidates } from './lib/arena-world.mjs';
import { garderEveille } from './lib/eveil.mjs';
import { limitePuissance, decrireLimite, eveilDe, RARETES_V2, classeRarete, nomResultat } from './lib/puissance.mjs';
import { collectionSignature } from './lib/plan.mjs';

const { G, version } = await loadEngine(); const CH = G.CHAR_BY_ID;
const GEAR_REQUEST = (() => { try { return JSON.parse(process.env.KITSU_GEAR || '{}'); } catch { return {}; } })();
const ROSTER_MODE = GEAR_REQUEST.roster === 'global' ? 'global' : 'owned';
const OWNED_IDS = new Set(Object.keys(SAVE.owned || {}).filter(id => SAVE.owned[id] > 0).map(Number));
// Raid : le jeu n'applique pas de plafond de puissance, sauf demande explicite --limite.
const LIM = limitePuissance(G, SAVE, arg('limite') ? {} : { sansLimite: true }), EV = eveilDe(SAVE, G, LIM);
const TOUS = RAIDS(G), RA = arg('raid', 'tous'), LISTE = RA === 'tous' ? TOUS : TOUS.filter(r => r.id === RA);
if (!LISTE.length) { console.log(`Raid inconnu : ${RA}. Raids du jeu : ${TOUS.map(r => r.id).join(', ')}`); process.exit(1); }
const NIV = ROSTER_MODE === 'global' ? 'mixte' : arg('niveaux', 'actuel');
const MIN = ROSTER_MODE === 'global' ? 0 : +arg('min-niveau', 60);
const globalX = id => ROSTER_MODE === 'global' && !OWNED_IDS.has(id) && String(classeRarete(CH[id]) || '').endsWith('-X');
const LV = id => ROSTER_MODE === 'global'
  ? (OWNED_IDS.has(id) ? (EV.eveillee(id) ? 100 : lvOf(id)) : globalX(id) ? 100 : 99)
  : NIV === '99' ? EV.niveauMax(id) : lvOf(id);
const ST = id => OWNED_IDS.has(id) ? stOf(id) : 0;
const nom = id => CH[id]?.n || String(id);
let IDS = (ROSTER_MODE === 'global' ? Object.keys(CH || {}).map(Number) : [...OWNED_IDS])
  .filter(id => CH[id] && !CH[id].prototype && !CH[id].raidExclusive && RARETES_V2.includes(classeRarete(CH[id])) &&
    (ROSTER_MODE === 'global' || NIV === '99' || lvOf(id) >= MIN));
const actuelle = (SAVE.team || []).map(Number).filter(id => IDS.includes(id));
// Les possedees conservent leur niveau/etoiles; les absentes du catalogue global sont au niveau 99 / 0 etoile.
const MAXC = +arg('max-cartes', 16);
if (ROSTER_MODE !== 'global' && IDS.length > MAXC) {
  const tri = IDS.sort((a, b) => LV(b) - LV(a) || (CH[b].pw || 0) - (CH[a].pw || 0));
  const moitie = LIM.actif ? tri.filter(id => CH[id].r !== 'M').slice(0, MAXC >> 1) : [];
  IDS = [...new Set([...actuelle.filter(id => IDS.includes(id)), ...moitie, ...tri])].slice(0, MAXC);
}
if (IDS.length < 3) { console.log(ROSTER_MODE === 'global' ? 'Moins de 3 cartes jouables dans le catalogue du moteur.' : `Moins de 3 cartes LR, UR ou SSR ${NIV === '99' ? '' : `au niveau ${MIN} ou plus `}dans la sauvegarde exportee.`); process.exit(1); }
const mk = ids => ids.map(id => ({ id, lv: LV(id), stars: ST(id), ...(EV.eveillee(id) || globalX(id) ? { awakened: true } : {}) })); // Raid : Eveil de la carte seulement
const pool = await makePool(arg('fils') ? +arg('fils') : undefined);
const N = +arg('tirages', 8), TAILLES = [3, 2];
log(LIM.actif ? decrireLimite(LIM) : 'raid : pas de limite de puissance (le jeu ne la verifie pas pour les raids)');
log(`${LISTE.length} raid${LISTE.length > 1 ? 's' : ''} : ${LISTE.map(r => r.nom).join(', ')}`);
log(`moteur ${version}, ${IDS.length} cartes ${ROSTER_MODE === 'global' ? 'du catalogue global (toutes raretes)' : (NIV === '99' ? 'niveau 99' : 'niveau ' + MIN + ' ou plus')}, ${pool.n} fils`);
const S_ = [...IDS].sort((a, b) => a - b);
const cle = t => t.slice().sort((a, b) => a - b).join('-');
let tr = [], rosterCoverage = null;
if (ROSTER_MODE === 'global') {
  // Bounded deterministic sampling with every playable card as an anchor.
  const cards = S_.map(id => ({
    id,
    base: G.baseCardId(id),
    power: (Number(CH[id]?.pw) || Number(G.cardPower(id)) || 0) * (1 + ST(id) * 0.04) * (LV(id) / 99),
  }));
  const candidates = worldCandidates(cards, team => LIM.ok(team.map(c => c.id)), 8, 67);
  tr = candidates.map(team => team.map(c => c.id));
  const represented = new Set(tr.flat());
  rosterCoverage = { cards: IDS.length, represented: represented.size, candidates: tr.length, perCard: 8, exhaustive: false };
} else {
  for (let a = 0; a < S_.length; a++) for (let b = a + 1; b < S_.length; b++) for (let c = b + 1; c < S_.length; c++)
    if (LIM.ok([S_[a], S_[b], S_[c]])) tr.push([S_[a], S_[b], S_[c]]);
}
if (actuelle.length === 3 && LIM.ok(actuelle) && !tr.some(t => cle(t) === cle(actuelle))) tr.push(actuelle);
if (ROSTER_MODE === 'global') rosterCoverage = { ...rosterCoverage, represented: new Set(tr.flat()).size, candidates: tr.length };
if (ROSTER_MODE === 'global') log(`Catalogue global : ${rosterCoverage.represented}/${rosterCoverage.cards} cartes representees dans ${rosterCoverage.candidates} trios`);
if (!tr.length) { log('Aucun trio legal dans ce perimetre.'); await pool.close(); process.exit(1); }
// Cases : groupe de coequipiers x nombre de joueurs. Memes coequipiers pour tous les trios (comparaison juste).
// 5.66 : x raids. Premier tour avec plusieurs raids : coequipiers « bons » seulement (6 fois moins de raids), finale : tous les cas.
const cases = (n, graine, tous = true) => LISTE.flatMap(r => GROUPES.filter(g => tous || LISTE.length === 1 || g.id === 'bons').flatMap(g => { const gi = GROUPES.indexOf(g);
  return TAILLES.map(t => ({ id: `${r.id}:${g.id}-${t}`, raid: r.id, cas: `${g.id}-${t}`, groupe: g.id, joueurs: t, autres: tirages(G, g, n, t - 1, graine + gi * 101 + t) })); }));
const eveil = garderEveille(), T0 = Date.now();
async function evaluer(trios, n, graine, detail, tous = true) {
  const C = cases(n, graine, tous), jobs = trios.flatMap(t => C.map(c => ({ type: 'raid', raid: c.raid, moi: mk(t), autres: c.autres, graine, detail })));
  const r = await pool.runAll(jobs, {}, {}, 2);
  return { C, res: trios.map((t, i) => Object.fromEntries(C.map((c, k) => [c.id, r[i * C.length + k]]))), raids: jobs.length * n };
}
log(`${tr.length} trios, ${cases(1, 1, false).length} cas au premier tour, ${cases(1, 1).length} en finale (raids x coequipiers moyens, bons, forts x a 3 et a 2 joueurs), ${N} tirages par cas`);
const E1 = await evaluer(tr, N, 7919, false, false); let raids = E1.raids;
const note = r => Object.values(r).reduce((a, x) => a + x.win / x.n, 0) / Object.keys(r).length;
const pre = tr.map((t, i) => ({ t, r: E1.res[i], note: note(E1.res[i]) })).sort((a, b) => b.note - a.note);
log(`premier tour : ${raids} raids en ${Math.round((Date.now() - T0) / 1000)} s ; en tete ${pre.slice(0, 3).map(x => x.t.map(nom).join(' / ') + ' ' + Math.round(100 * x.note) + ' %').join(' ; ')}`);
// Finale : les meilleurs et ton trio actuel, 3 fois plus de tirages (autres coequipiers), avec le detail par carte.
// 5.66 : avec plusieurs raids, aussi les 3 meilleurs de chaque raid (un trio peut briller sur un seul raid).
const fin0 = pre.slice(0, +arg('finale', 10)).map(x => x.t); if (actuelle.length === 3 && !fin0.some(t => cle(t) === cle(actuelle))) fin0.push(actuelle);
if (LISTE.length > 1) for (const r of LISTE) { const nR = x => Object.entries(x.r).filter(([k]) => k.startsWith(r.id + ':')).reduce((a, [, v]) => a + v.win / v.n, 0);
  for (const x of [...pre].sort((a, b) => nR(b) - nR(a)).slice(0, 3)) if (!fin0.some(t => cle(t) === cle(x.t))) fin0.push(x.t); }
const E2 = await evaluer(fin0, 3 * N, 104729, true); raids += E2.raids;
const pct = (x, k) => +(100 * x[k] / x.n).toFixed(1);
const ligne = (t, r) => {
  // par[cas] : tous raids confondus (meme forme qu'avant 5.66, lue par l'onglet Raids) ; parRaid[id] : victoires sur ce raid.
  const som = {}; for (const [k, x] of Object.entries(r)) { const c = k.split(':').pop(), d = som[c] ||= { n: 0, win: 0, etape: 0, part: 0, causes: {} }; d.n += x.n; d.win += x.win; d.etape += x.etape; d.part += x.part; for (const [q, v] of Object.entries(x.causes || {})) d.causes[q] = (d.causes[q] || 0) + v; }
  const par = Object.fromEntries(Object.entries(som).map(([k, x]) => [k, { victoire: pct(x, 'win'), etape: +(x.etape / x.n).toFixed(2), part: +(100 * x.part / x.n).toFixed(1), causes: x.causes }]));
  const parRaid = Object.fromEntries(LISTE.map(R => { const v = Object.entries(r).filter(([k]) => k.startsWith(R.id + ':')).map(([, x]) => x); return [R.id, +(100 * v.reduce((a, x) => a + x.win / x.n, 0) / Math.max(1, v.length)).toFixed(1)]; }));
  const cartes = {}; for (const x of Object.values(r)) for (const [k, c] of Object.entries(x.cartes || {})) { const d = cartes[k] ||= { degats: 0, ruptures: 0, gardes: 0, part: 0, n: 0 }; d.degats += c.degats; d.ruptures += c.ruptures; d.gardes += c.gardes; d.part += c.part; d.n += x.n; }
  const roles = t.map((id, i) => { const c = cartes['p0-' + i] || { n: 1 }; const n = c.n || 1; return { id, carte: nom(id), part: +(100 * (c.part || 0) / n).toFixed(1), ruptures: +((c.ruptures || 0) / n).toFixed(1), gardes: +((c.gardes || 0) / n).toFixed(1) }; });
  const maxP = Math.max(...roles.map(x => x.part)); roles.forEach(x => x.role = x.ruptures >= 1.5 && x.part < maxP ? 'rupture' : x.part >= maxP * 0.6 ? 'degats' : 'soutien');
  return { ids: t, equipe: t.map(nom), niveaux: t.map(LV), etoiles: t.map(ST), note: +(100 * note(r)).toFixed(1), par, parRaid, roles };
};
const fin = fin0.map((t, i) => ligne(t, E2.res[i])).sort((a, b) => b.note - a.note);
const act = actuelle.length === 3 ? fin.find(x => cle(x.ids) === cle(actuelle)) || null : null;
fin.slice(0, 5).forEach((x, i) => log(`  ${i + 1}. ${x.equipe.join(' / ')} : ${x.note} % de victoires en moyenne (bons a 3 : ${x.par['bons-3']?.victoire} %)`));
const parRaid = Object.fromEntries(LISTE.map(R => [R.id, { nom: R.nom, serie: R.serie, top: [...fin].sort((a, b) => b.parRaid[R.id] - a.parRaid[R.id]).slice(0, 5).map(x => ({ ids: x.ids, equipe: x.equipe, victoire: x.parRaid[R.id] })) }]));
if (LISTE.length > 1) for (const [, R] of Object.entries(parRaid)) log(`  ${R.nom} : ${R.top[0].equipe.join(' / ')} ${R.top[0].victoire} %`);
if (act) log(`  ton equipe : ${act.equipe.join(' / ')} : ${act.note} %`);
const out = { version, collection: collectionSignature(SAVE), date: new Date().toISOString(), rosterMode: ROSTER_MODE, rosterCoverage, niveaux: NIV, minNiveau: MIN, cartes: IDS.length, trios: tr.length, tirages: N, raids, duree: Math.round((Date.now() - T0) / 1000),
  vitesse: Math.round(raids / Math.max(1, (Date.now() - T0) / 1000)), groupes: GROUPES.map(g => ({ id: g.id, nom: g.nom, raretes: g.r, niveau: g.lv })), joueurs: TAILLES,
  raid: LISTE.length > 1 ? 'tous' : LISTE[0].id, raidsCalcules: LISTE, parRaid, limite: LIM.actif ? LIM.plafond : null,
  classement: fin, equipeActuelle: act, premierTour: pre.slice(0, 40).map(x => ({ ids: x.t, note: +(100 * x.note).toFixed(1) })) };
const OUTPUT = nomResultat(ROSTER_MODE === 'global' ? 'raid-global' : 'raid', LIM);
out.puissance = { plafond: LIM.actif ? LIM.plafond : null, transcendances: LIM.rb ?? null };
ecrire(OUTPUT, out);
log(`termine : resultats\\${OUTPUT}`);
eveil.fin(); await pool.close(); process.exit(0);
