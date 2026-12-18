import {bannerRoster} from './lib/banner-roster.mjs';
// Conseils de choix de cartes, calcules avec le moteur du jeu sur tes cartes :
//   collectifs (les 6 a cocher), plan d'XP (quelle carte monter, jusqu'ou), valeur des cartes des bannieres ouvertes,
//   valeur individuelle des cartes et priorite des bannieres selon leur apport PVE/PVP.
//   marche : lots du marche qui valent une offre d'echange, offres recues a accepter ou non.
//   invocation (5.70) : banniere a ouvrir (normales et Souvenirs) et valeur d'un ticket LR, avec tes cartes possedees.
//   node conseils.mjs [--parties collectifs,xp,marche,invocation] [--fils 10]
import {quickBannerBudget,browseBannerPools,quickPanel} from './lib/banner-quick.mjs';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { ouvrirJournal, h53 } from './lib/journal.mjs';
import { loadEngine, engineDir } from './lib/charger.mjs';
import { observedModel, observedPrior, moduleDelta } from './lib/strategie.mjs';
import { regressionReport, nativeModuleCost } from './lib/strategic-audit.mjs';
import { makePool } from './lib/pool.mjs';
import { dir as D } from './lib/chemins.mjs';
import { readJ, arg, log, SAVE, POIDS, W0, WA, lvOf, stOf, fightSets, shuffle, ecrire } from './lib/commun.mjs';
import { limitePuissance, decrireLimite, eveilDe, classeRarete, nomResultat } from './lib/puissance.mjs';
import { collectionSignature } from './lib/plan.mjs';
import { isOwnedCard, nativeCampaignTeams, globalCardRanks, nextDuplicatePlan, legalInvocationTrios, invocationGains, invocationUtility, bannerValue, collectiveUnlocks, retainCandidates, invocationStage, invocationCatalogue, memoryShortlist, catalogueProgress, catalogueChanges, sampleInvocationTrios } from './lib/invocation.mjs';
import { optimizationProfile, profile as campaignProfile } from './lib/campaign.mjs';
const { G, B, version } = await loadEngine(); const CH = G.CHAR_BY_ID, R = { M: 'LR', L: 'UR', E: 'SSR' };
const pool = await makePool(arg('fils') ? +arg('fils') : Math.min(6,Math.max(1,(await import('node:os')).availableParallelism()-1)),version);
const PARTS = String(arg('parties', 'collectifs,xp,marche')).split(',');
const sets = fightSets(G, B), BENCH = [...shuffle(sets.nmMulti, 3).slice(0, 70), ...shuffle(sets.nmBoss, 4).slice(0, 50)], QUICK = BENCH.filter((_, i) => i % 3 === 0);
const nom = id => CH[id]?.n || String(id), noms = t => t.map(nom).join(' / '), baseCard = id => +(G.baseCardId?.(+id) ?? CH[+id]?.lrxBase ?? id);
// 5.62 : limite de puissance (V2) sur tous les trios essayes, Eveil (aw / awakened) sur chaque carte.
const LIM = limitePuissance(G, SAVE), EV = eveilDe(SAVE, G, LIM), okT = t => LIM.ok(t);
const isAwakened = id => EV.eveillee(id) || (SAVE.eveil?.cartes || []).some(x => baseCard(+x) === baseCard(id));
const mk = (ids, o = {}) => ids.map(id => ({ id, lv: o.lv?.[id] ?? (isAwakened(id) ? 100 : lvOf(id)), stars: o.stars?.[id] ?? stOf(id), ...((o.lk?.[id] || SAVE.lk?.[id]) ? { lk: o.lk?.[id] || SAVE.lk[id] } : {}), ...EV.champs(id), ...(isAwakened(id) || o.awakened?.[id] ? { awakened: true, lv: 100 } : {}) }));
const W = WA;
const evalTeams = async (teams, fl = BENCH, seeds = [1, 2]) => { const r = await pool.runAll(teams.flatMap(t => fl.map(f => ({ team: t, fights: [f], seeds }))), W, { stop2: true }, 12); const per = fl.length; return teams.map((_, k) => { const x = r.slice(k * per, (k + 1) * per), n = x.reduce((a, y) => a + y.n, 0); const s2 = x.reduce((a, y) => a + y.s2, 0) / n, s3 = x.reduce((a, y) => a + y.s3, 0) / n; return { s2, s3, v: s3 + 0.25 * s2 }; }); };
const pct = x => +(100 * x).toFixed(1);
const out = { version, date: new Date().toISOString(), collection: collectionSignature(SAVE), combats: BENCH.length, puissance: LIM.actif ? { plafond: LIM.plafond, transcendances: LIM.rb } : null };
// 5.70 : seulement les trios que tu possedes encore (apres une Transcendance, dernier.json garde les anciens).
const possede = id => isOwnedCard(G, SAVE, EV, id);
const NATIVE_TEAMS = nativeCampaignTeams(readJ(D('resultats', nomResultat('cauchemar3', LIM))), SAVE, G, EV).filter(okT);
// Les rapports natifs Campaign restent utilisés en interne pour mesurer la valeur individuelle des cartes.
const TEAMS = NATIVE_TEAMS;
log(decrireLimite(LIM));
const own = Object.keys(SAVE.owned || {}).map(Number).filter(id => ['M', 'L', 'E'].includes(CH[id]?.r));
log(`moteur ${version}, ${pool.n} fils, ${BENCH.length} combats de reference (Cauchemar Extreme : plusieurs ennemis et boss)`);

// ---------- 1. Collectifs : les 6 a cocher quand une carte en a plus ----------
if (PARTS.includes('collectifs')) {
  out.collectifs = [];
  const {valid,scenes}=await import('./lib/v2search/search.mjs');
  const inventoryKnown=Array.isArray(SAVE.gear?.items);
  const state=inventoryKnown?G.gearState(structuredClone(SAVE)):null;
  const stock=new Map((state?.items||[]).map(m=>[String(m.uid),m]));
  const knownTeams=[...TEAMS,...[SAVE.team,SAVE.pve?.team].filter(t=>Array.isArray(t)&&t.length===3&&t.every(id=>Number.isSafeInteger(+id)&&possede(+id))).map(t=>t.map(Number))];
  const roster=own.filter(possede).sort((a,b)=>(CH[b].atk||0)+(CH[b].def||0)-(CH[a].atk||0)-(CH[a].def||0));
  if(!knownTeams.length){const t=legalInvocationTrios(roster.slice(0,24),baseCard,okT).next().value;if(t)knownTeams.push(t);}
  const refs=[...new Map(knownTeams.filter(t=>t.every(id=>CH[id])&&okT(t)&&new Set(t.map(baseCard)).size===3).map(t=>[t.map(baseCard).sort((a,b)=>a-b).join(','),t])).values()].slice(0,8);
  const legal=(t,pvp=false)=>valid(G,t,LIM.plafond,pvp);
  const buildLinks=ids=>{
    const linked=G.linkPlan(ids,SAVE.lk||{}).kept;
    let team=mk(ids,{lv:Object.fromEntries(ids.map(id=>[id,isAwakened(id)||classeRarete(CH[id])==='LR-X'?100:99]))}).map(c=>({...c,base:baseCard(c.id),awakened:!!c.awakened||classeRarete(CH[c.id])==='LR-X',slots:G.gearSlots(!!c.awakened||classeRarete(CH[c.id])==='LR-X'),lk:(linked[c.id]||[]).map(G.linkKey),g:[]}));
    if(!legal(team))return null;
    // Keep only existing physical modules that remain legal after replacing a card.
    for(let i=0;i<team.length;i++)for(const uid of state?.eq?.[team[i].id]||[]){
      const m=stock.get(String(uid));if(!m||team[i].g.length>=team[i].slots)continue;
      const next=team.map((c,j)=>i===j?{...c,g:[...c.g,{...m,stockId:m.uid}]}:c);
      if(legal(next))team=next;
    }
    return team;
  };
  const enemyPanel=scenes(G,{mode:'arena',cap:LIM.plafond}).filter(x=>legal(x.team,true));
  const foes=enemyPanel.filter((_,i)=>i%Math.max(1,Math.ceil(enemyPanel.length/6))===0);
  const fights=QUICK.slice(0,12),seeds=Array.from({length:8},(_,i)=>81000+i*7919), cache=new Map();
  async function scoreLinks(ids){
    const t=buildLinks(ids);if(!t||!fights.length)return null;
    const key=JSON.stringify(t);if(cache.has(key))return cache.get(key);
    const jobs=fights.map(f=>({type:'coachFight',team:t,fights:[f],seeds}));
    const pvp=legal(t,true)&&foes.length?foes.map(e=>({type:'coachDuel',team:t,enemy:e.team,seeds})):[];
    const rows=await pool.runAll([...jobs,...pvp],W,{},4);
    const pve=rows.slice(0,jobs.length).reduce((a,r)=>a+r.s3,0)/(jobs.length*seeds.length);
    const arena=pvp.length?rows.slice(jobs.length).reduce((a,r)=>a+r.win,0)/(pvp.length*seeds.length):null;
    const result={v:pve,pvp:arena,team:t};cache.set(key,result);return result;
  }
  out.collectifsDeblocables=[];
  for(const candidate of collectiveUnlocks(G,SAVE,refs,okT,48)){
    const after=await scoreLinks(candidate.after);if(!after||!after.team.some(c=>c.lk.includes(candidate.key)))continue;
    const before=await scoreLinks(candidate.before);if(!before)continue;
    const gains=invocationGains(before,after);
    out.collectifsDeblocables.push({key:candidate.key,nom:candidate.name,stat:candidate.stat,bonus:candidate.bonus,manquantes:candidate.missing,ajouter:candidate.added,remplacer:candidate.replaced,avant:{pve:pct(before.v),pvp:before.pvp==null?null:pct(before.pvp)},apres:{pve:pct(after.v),pvp:after.pvp==null?null:pct(after.pvp)},...gains});
  }
  out.collectifsDeblocables.sort((a,b)=>Math.max(b.gainPve??-100,b.gainPvp??-100)-Math.max(a.gainPve??-100,a.gainPvp??-100));
  out.collectifsMeta={references:refs.length,inventoryKnown,combats:fights.length,adversaires:foes.length,tirages:seeds.length,limiteCandidats:48};
  const comb = (arr, k) => { const r = []; const f = (s, c) => { if (c.length === k) { r.push(c); return; } for (let i = s; i < arr.length; i++) f(i + 1, [...c, arr[i]]); }; f(0, []); return r; };
  for (const t of TEAMS) {
    const plan = G.linkPlan(t, SAVE.lk || {}), act = G.activeLinks(t), lignes = [];
    for (const id of t) {
      const mine = act.filter(l => l.ids.includes(id)); if (mine.length <= G.LINK_CAP) continue;
      const keys = mine.map(l => G.linkKey(l)), defaut = (SAVE.lk?.[id]?.length ? SAVE.lk[id] : mine.slice().sort(G.linkOrder).slice(0, G.LINK_CAP).map(l => G.linkKey(l)));
      const cs = comb(keys, G.LINK_CAP).slice(0, 252);
      const q = await evalTeams(cs.map(c => mk(t, { lk: { [id]: c } })), QUICK, [1]);
      const top = cs.map((c, i) => ({ c, v: q[i].v })).sort((a, b) => b.v - a.v).slice(0, 4).map(x => x.c);
      const fin = await evalTeams([mk(t, { lk: { [id]: defaut } }), ...top.map(c => mk(t, { lk: { [id]: c } }))]);
      const best = fin.slice(1).map((r, i) => ({ c: top[i], ...r })).sort((a, b) => b.v - a.v)[0], base = fin[0];
      const label = k => { const l = mine.find(x => G.linkKey(x) === k); return `${l.name} (+${typeof G.linkPct === 'function' ? G.linkPct(l, t) : l.pct} % ${({ atk: 'ATK', def: 'DEF', hp: 'PV', crit: 'critique', spd: 'VIT' })[l.stat] || l.stat})`; };
      lignes.push({ carte: nom(id), id, actifs: mine.length, conseil: best.c.map(label), cles: best.c, retirer: keys.filter(k => !best.c.includes(k)).map(label), avant: { s2: pct(base.s2), s3: pct(base.s3) }, apres: { s2: pct(best.s2), s3: pct(best.s3) }, utile: best.v - base.v > 0.01 });
      log(`collectifs ${nom(id)} (${noms(t)}) : 2+ etoiles ${pct(base.s2)} puis ${pct(best.s2)} %`);
    }
    // Les choix ci-dessus sont faits carte par carte : on verifie qu'ensemble ils restent meilleurs.
    const ut = lignes.filter(l => l.utile); let ensemble = null;
    if (ut.length > 1) { const [b0, b1] = await evalTeams([mk(t), mk(t, { lk: Object.fromEntries(ut.map(l => [l.id, l.cles])) })]); const seul = ut.slice().sort((a, b) => (b.apres.s3 + b.apres.s2 / 4) - (a.apres.s3 + a.apres.s2 / 4))[0]; ensemble = { avant: { s2: pct(b0.s2), s3: pct(b0.s3) }, apres: { s2: pct(b1.s2), s3: pct(b1.s3) }, utile: 100 * b1.v > seul.apres.s3 + seul.apres.s2 / 4 + 1, seul: seul.carte }; log(`collectifs ensemble (${noms(t)}) : ${ensemble.avant.s2} puis ${ensemble.apres.s2} %`); }
    out.collectifs.push({ equipe: noms(t), ids: t, cartes: lignes, ensemble });
  }
}
// ---------- 2. Plan d'XP : quelle carte monter, jusqu'ou, gain par tranche de 10 000 XP ----------
// Pour chaque carte pas encore au niveau 99, on cherche le trio ou elle sert le mieux (avec tes meilleures equipes),
// puis on compare ce trio a ta meilleure equipe actuelle a plusieurs niveaux.
if (PARTS.includes('xp')) {
  const cum = l => { let c = 0; for (let k = 1; k < l; k++) c += G.XP_NEED(k) || 0; return c; };
  const ref = TEAMS[0], refR = ref ? (await evalTeams([mk(ref)]))[0] : { v: 0, s2: 0, s3: 0 };
  const cands = own.filter(id => lvOf(id) < 99).sort((a, b) => ('MLE'.indexOf(CH[a].r) - 'MLE'.indexOf(CH[b].r)) || (CH[b].atk + CH[b].def) - (CH[a].atk + CH[a].def)).slice(0, 8);
  // Cout en combats (estimation) : XP du combat le plus payant des combats de reference, gagne a 3 etoiles
  // (recompense = fightXp x (0,6 + 0,2 x etoiles) x multiplicateur de difficulte, ce dernier n'est pas expose : compte 1).
  const xpCombat = Math.max(1, ...BENCH.map(f => { try { return (G.fightXp?.(G.findFight(f)) || 0) * 1.2; } catch { return 0; } }));
  const combatsPour = xp => Math.ceil(xp / xpCombat);
  const rows = [];
  for (const id of cands) {
    const trios = []; for (const t of TEAMS) for (let k = 0; k < 3; k++) if (!t.includes(id)) { const x = t.slice(); x[k] = id; if (okT(x)) trios.push(x); }
    if (!trios.length) continue;
    const q = await evalTeams(trios.map(t => mk(t, { lv: { [id]: 99 } })), QUICK, [1]), t = trios[q.map((r, i) => [r.v, i]).sort((x, y) => y[0] - x[0])[0][1]];
    const l0 = lvOf(id), paliers = [...new Set([l0, ...[l0 + 10, l0 + 25, 60, 80, 99].filter(x => x > l0 && x <= 99)])].sort((x, y) => x - y);
    const r = await evalTeams(paliers.map(L => mk(t, { lv: { [id]: L } })));
    const pts = paliers.map((L, i) => ({ niveau: L, xp: cum(L) - cum(l0), s2: pct(r[i].s2), s3: pct(r[i].s3), v: r[i].v }));
    const best = pts.slice(1).map(p => ({ ...p, parDixMille: Math.max(0, p.v - Math.max(pts[0].v, refR.v)) * 100 / Math.max(1, p.xp / 10000) })).sort((x, y) => y.parDixMille - x.parDixMille)[0];
    const fin = pts.at(-1), depasse = fin.v > refR.v + 0.01;
    rows.push({ carte: nom(id), id, rarete: R[CH[id].r], niveau: l0, paliers: pts.map(({ v, ...p }) => ({ ...p, combats: combatsPour(p.xp) })), depasse, conseil: depasse && best ? { jusqua: best.niveau, xp: best.xp, combats: combatsPour(best.xp), gainParDixMille: +best.parDixMille.toFixed(2), s2: best.s2, s3: best.s3 } : null });
    log(`xp ${nom(id)} niv ${l0} dans ${noms(t)} : ${pts.map(p => `${p.niveau}:${p.s2}%`).join(' ')} (ref ${pct(refR.s2)}%)`);
  }
  out.xp = { xpParCombat: Math.round(xpCombat), reference: ref ? { s2: pct(refR.s2), s3: pct(refR.s3) } : null, cartes: rows.sort((a, b) => (b.conseil?.gainParDixMille || 0) - (a.conseil?.gainParDixMille || 0) || b.paliers.at(-1).s3 - a.paliers.at(-1).s3) };
}
// ---------- 3. Valeur des cartes des bannieres ouvertes ----------
if (PARTS.includes('tirage') && TEAMS.length) {
  const now = Date.now(), bans = (G.BANNERS || []).filter(b => b.until > now && (b.opens || b.from || 0) <= now);
  const byName = n => Object.values(CH).find(c => c.n === n)?.id;
  const baseTeam = TEAMS[0], base = baseTeam ? (await evalTeams([mk(baseTeam)]))[0] : { v: 0, s2: 0, s3: 0 };
  const top8 = [...new Set(TEAMS.flat())].concat(own.sort((a, b) => (CH[b].atk + CH[b].def) - (CH[a].atk + CH[a].def))).filter((x, i, a) => a.indexOf(x) === i).slice(0, 8)
  // 5.62 : avec la limite de puissance, une LR ne va plus avec deux LR : on ajoute tes 4 meilleures UR / SSR pour les paires.
  if (LIM.actif) top8.push(...own.filter(id => CH[id].r !== 'M' && !top8.includes(id)).sort((a, b) => (CH[b].atk + CH[b].def) - (CH[a].atk + CH[a].def)).slice(0, 4));
  const pairs = []; for (let a = 0; a < top8.length; a++) for (let b = a + 1; b < top8.length; b++) pairs.push([top8[a], top8[b]]);
  out.tirage = [];
  for (const b of bans) {
    const cartes = [...(b.pool?.M || []).map(n => [n, 'LR']), ...(b.pool?.L || []).map(n => [n, 'UR'])].map(([n, r]) => ({ id: byName(n), n, r })).filter(x => x.id);
    const lignes = [];
    for (const c of cartes) {
      const deja = !!SAVE.owned?.[c.id];
      const cand = deja ? [] : pairs.map(p => [c.id, ...p]).filter(okT);
      let best = null;
      if (deja) { const t = TEAMS.find(t => t.includes(c.id)); if (t) { const r = (await evalTeams([mk(t, { stars: { [c.id]: stOf(c.id) + 1 } })]))[0]; best = { t, ...r }; } }
      else if (cand.length) { const q = await evalTeams(cand.map(t => mk(t, { lv: { [c.id]: 99 } })), QUICK, [1]); const k = q.map((r, i) => ({ i, v: r.v })).sort((a, b2) => b2.v - a.v)[0]; const t = cand[k.i]; const r = (await evalTeams([mk(t, { lv: { [c.id]: 99 } })]))[0]; best = { t, ...r }; }
      lignes.push({ carte: c.n, id: c.id, rarete: c.r, possedee: deja, s2: best ? pct(best.s2) : null, s3: best ? pct(best.s3) : null, gain: best ? +(100 * (best.v - base.v)).toFixed(1) : null });
    }
    lignes.sort((a, b2) => (b2.gain ?? -99) - (a.gain ?? -99));
    const lr = lignes.filter(x => x.rarete === 'LR' && x.gain != null);
    out.tirage.push({ banniere: b.series, fin: b.until, cartes: lignes, gainMoyenLR: lr.length ? +(lr.reduce((a, x) => a + Math.max(0, x.gain), 0) / lr.length).toFixed(1) : null, reference: { s2: pct(base.s2), s3: pct(base.s3) } });
    log(`banniere ${b.series} : meilleure carte ${lignes[0]?.carte} (+${lignes[0]?.gain}), gain moyen d'une LR ${out.tirage.at(-1).gainMoyenLR}`);
  }
}
// ---------- 5. Marche (echanges carte contre carte) : lots qui valent une offre, offres recues ----------
// Valeur d'une carte pour toi : gain de ton meilleur trio quand elle y entre (a son niveau), sur les combats de reference.
if (PARTS.includes('marche') && SAVE.market && TEAMS.length) {
  const baseTeam = TEAMS[0], base = baseTeam ? (await evalTeams([mk(baseTeam)]))[0] : { v: 0, s2: 0, s3: 0 };
  const top8 = [...new Set(TEAMS.flat())].concat(own.slice().sort((a, b) => (CH[b].atk + CH[b].def) - (CH[a].atk + CH[a].def))).filter((x, i, a) => a.indexOf(x) === i).slice(0, 8)
  // 5.62 : avec la limite de puissance, une LR ne va plus avec deux LR : on ajoute tes 4 meilleures UR / SSR pour les paires.
  if (LIM.actif) top8.push(...own.filter(id => CH[id].r !== 'M' && !top8.includes(id)).sort((a, b) => (CH[b].atk + CH[b].def) - (CH[a].atk + CH[a].def)).slice(0, 4));
  const pairs = []; for (let a = 0; a < top8.length; a++) for (let b = a + 1; b < top8.length; b++) pairs.push([top8[a], top8[b]]);
  const memo = new Map();
  // 5.66 : une carte achetee garde son niveau et ses etoiles (regle V2) : le lot est joue avec les siennes.
  const valeur = async (id, lv, st = 0) => {
    const k = id + ':' + lv + ':' + st; if (memo.has(k)) return memo.get(k);
    const cand = pairs.filter(p => !p.includes(id)).map(p => [id, ...p]).filter(okT), o = { lv: { [id]: lv }, stars: { [id]: Math.min(7, +st || 0) } };
    if (!cand.length) { const v = { ids: null, gain: null, s2: null, horsLimite: true }; memo.set(k, v); return v; }
    const q = await evalTeams(cand.map(t => mk(t, o)), QUICK, [1]), i = q.map((r, j) => [r.v, j]).sort((x, y) => y[0] - x[0])[0][1];
    const r = (await evalTeams([mk(cand[i], o)]))[0], v = { ids: cand[i], gain: +(100 * (r.v - base.v)).toFixed(1), s2: pct(r.s2) }; memo.set(k, v); return v;
  };
  const utiles = new Set(TEAMS.flat()), M = SAVE.market;
  // 5.65 : marche V2 (ventes a prix fixe, encheres, echanges) : pour chaque carte, le lot le moins cher en Ki (prix fixe ou
  // enchere en cours), sinon le meilleur niveau en echange. Prix compares a la banniere : une LR garantie par le pity coute 2 500 Ki.
  const vus = new Map(), lotDe = new Map();
  for (const l of M.lots || []) { const c = CH[l.card]; if (!c || !['M', 'L', 'E'].includes(c.r) || SAVE.owned?.[l.card]) continue; const lv = l.lv || 1;
    if (!vus.has(l.card) || vus.get(l.card) < lv) vus.set(l.card, lv);
    const p = l.mode !== 'exchange' && Number.isFinite(l.price) ? l.price : null, b = lotDe.get(l.card);
    if (p != null && (!b || b.prix == null || p < b.prix)) lotDe.set(l.card, { prix: p, mode: l.mode, niveau: lv, etoiles: l.st || 0, fin: l.ends || null });
    else if (!b) lotDe.set(l.card, { prix: null, mode: l.mode || 'exchange', niveau: lv, etoiles: l.st || 0, fin: l.ends || null }); }
  // 5.66 : toutes les cartes en vente sont essayees (exclusives, edition, raid, MR comprises), pas seulement les 25 plus fortes.
  const forceDe = id => (CH[id].atk + CH[id].def) * (lotDe.get(id)?.prix != null ? 2 : 1);
  const cand = [...vus.keys()].sort((a, b) => forceDe(b) - forceDe(a)).slice(0, 60);
  const lots = []; for (const id of cand) { const L = lotDe.get(id), lv = L?.prix != null ? L.niveau : vus.get(id), v = await valeur(id, lv, L?.prix != null ? L.etoiles : 0);
    lots.push({ carte: nom(id), id, rarete: R[CH[id].r], niveau: lv, prix: L?.prix ?? null, mode: L?.mode || null, etoiles: L?.etoiles || 0, fin: L?.fin || null,
      parMilleKi: L?.prix && v.gain != null ? +(1000 * v.gain / L.prix).toFixed(2) : null, ...v }); }
  lots.sort((a, b) => b.gain - a.gain);
  // A proposer en echange : tes cartes de meme rarete qui ne sont dans aucune de tes meilleures equipes.
  const aDonner = r => own.filter(id => CH[id].r === r && !utiles.has(id)).sort((a, b) => (CH[a].atk + CH[a].def) - (CH[b].atk + CH[b].def)).slice(0, 3).map(nom);
  const offres = [];
  for (const lot of M.mine || []) for (const f of lot.offers || []) {
    if (!CH[f.card]) continue; const v = await valeur(f.card, f.lv || 1), garde = utiles.has(lot.card);
    offres.push({ donnes: nom(lot.card), donnesId: lot.card, recois: nom(f.card), recoisId: f.card, niveau: f.lv || 1, gain: v.gain, verdict: garde ? 'refuser : ta carte est dans une de tes meilleures equipes' : v.gain > 0.5 ? 'accepter' : 'sans interet pour tes equipes' });
  }
  // 5.66 : doublons pour monter a 7 etoiles une carte de tes meilleurs trios. Regle V2 lue dans le moteur : une copie recue
  // compte comme +1 copie, puis la fusion donne +1 etoile par copie (jamais les etoiles de la copie), plafond 7.
  // Gain mesure : le trio rejoue avec les etoiles atteintes. A 7 etoiles et niveau 99, la carte peut aussi etre eveillee (LR-X, X).
  const doublons = [];
  for (const id of [...utiles].filter(id => (stOf(id) || 0) < 7)) {
    const ventes = (M.lots || []).filter(l => +l.card === id && l.mode !== 'exchange' && Number.isFinite(+l.price) && +l.price > 0).sort((a, b) => a.price - b.price);
    if (!ventes.length) continue; const st = stOf(id) || 0, pris = ventes.slice(0, 7 - st), cout = pris.reduce((a, l) => a + +l.price, 0), vise = st + pris.length;
    const t = TEAMS.find(x => x.includes(id)), r = (await evalTeams([mk(t, { stars: { [id]: vise } })]))[0], r0 = (await evalTeams([mk(t)]))[0];
    doublons.push({ carte: nom(id), id, rarete: R[CH[id].r], etoiles: st, vise, copies: pris.length, enVente: ventes.length, cout, sept: vise >= 7, gain: +(100 * (r.v - r0.v)).toFixed(1),
      lots: pris.map(l => ({ prix: +l.price, mode: l.mode, fin: l.ends || null })) });
  }
  doublons.sort((a, b) => (b.sept - a.sept) || (b.gain - a.gain) || (a.cout - b.cout));
  const kiRendus = Number.isFinite(+SAVE.kiSpent) ? Math.max(0, Math.floor(0.25 * (+SAVE.kiSpent - (+SAVE.rb?.spent || 0)))) : null;
  const budget = { ki: Number.isFinite(+SAVE.ki) ? +SAVE.ki : null, rendusTranscendance: kiRendus };
  for (const l of lots) l.budgetOk = l.prix == null || budget.ki == null ? null : l.prix <= budget.ki;
  for (const d of doublons) d.budgetOk = budget.ki == null ? null : d.cout <= budget.ki;
  out.marche = { doublons, budget, reference: { s2: pct(base.s2) }, lots: lots.map(({ ids, ...l }) => ({ ...l, proposer: aDonner(CH[l.id].r) })), offres, total: (M.lots || []).length, pity: { ki: 2500, note: 'LR de la banniere garantie par le pity (50 tirages x10 a 50 Ki)' } };
  log(`marche : ${(M.lots || []).length} lots, ${lots.length} cartes evaluees, meilleure ${lots[0]?.carte} (${lots[0]?.gain > 0 ? "+" : ""}${lots[0]?.gain}), ${offres.length} offre(s) recue(s)`);
}
// ---------- 5. Souvenirs (5.63) ----------
// Apres une Transcendance, 7 jours de bannieres Souvenirs (G.MEMORY_BANNERS). Regle du jeu : la MR sort a 0,01 % par carte
// (MEMORY_MR_RATE est en pourcent), une LR, UR ou SSR sur deux vient du pool de la banniere, pity 50 (+1 par x10, x10 = 50 Ki)
// donne une LR du pool, jamais la MR. Les bannieres sont donc classees par la meilleure LR du pool, la MR est montree a part.
// Chaque carte des bannieres (MR, LR, UR) est mesuree comme pour les bannieres ouvertes : meilleur trio avec elle au niveau 99
// (ou une etoile de plus si tu l'as deja), sous le plafond du palier vise (--transcendance, 1 par defaut depuis le panneau).
if (PARTS.includes('souvenirs') && TEAMS.length) {
  const MB = Array.isArray(G.MEMORY_BANNERS) ? G.MEMORY_BANNERS : [];
  const byName = n => Object.values(CH).find(c => c.n === n)?.id;
  const baseTeam = TEAMS[0], base = baseTeam ? (await evalTeams([mk(baseTeam)]))[0] : { v: 0, s2: 0, s3: 0 };
  const top8 = [...new Set(TEAMS.flat())].concat(own.slice().sort((a, b) => (CH[b].atk + CH[b].def) - (CH[a].atk + CH[a].def))).filter((x, i, a) => a.indexOf(x) === i).slice(0, 8);
  if (LIM.actif) top8.push(...own.filter(id => CH[id].r !== 'M' && !top8.includes(id)).sort((a, b) => (CH[b].atk + CH[b].def) - (CH[a].atk + CH[a].def)).slice(0, 4));
  const pairs = []; for (let a = 0; a < top8.length; a++) for (let b = a + 1; b < top8.length; b++) pairs.push([top8[a], top8[b]]);
  const rar = c => c.appearanceRarity === 'MR' ? 'MR' : c.appearanceRarity === 'LR-X' ? 'LR-X' : R[c.r] || c.r;
  const bannieres = [];
  for (const b of MB) {
    const noms0 = [...new Set([...(b.pool?.MR || []), ...(b.pool?.M || []), ...(b.pool?.L || [])])];
    const cartes = noms0.map(n => ({ n, id: byName(n) })).filter(x => x.id && CH[x.id]);
    const lignes = [];
    for (const c of cartes) {
      const deja = !!SAVE.owned?.[c.id]; let best = null;
      if (deja) { const t = TEAMS.find(t => t.includes(c.id)); if (t) { const r = (await evalTeams([mk(t, { stars: { [c.id]: stOf(c.id) + 1 } })]))[0]; best = { t, ...r }; } }
      else { const cand = pairs.filter(p => !p.includes(c.id)).map(p => [c.id, ...p]).filter(okT); if (cand.length) { const q = await evalTeams(cand.map(t => mk(t, { lv: { [c.id]: 99 } })), QUICK, [1]); const k = q.map((r, i) => ({ i, v: r.v })).sort((x, y) => y.v - x.v)[0]; const t = cand[k.i]; const r = (await evalTeams([mk(t, { lv: { [c.id]: 99 } })]))[0]; best = { t, ...r }; } }
      lignes.push({ carte: c.n, id: c.id, rarete: rar(CH[c.id]), cout: LIM.actif ? LIM.cout([c.id]) : null, possedee: deja, s3: best ? pct(best.s3) : null, gain: best ? +(100 * (best.v - base.v)).toFixed(1) : null });
    }
    lignes.sort((x, y) => (y.gain ?? -1e9) - (x.gain ?? -1e9));
    const mr = lignes.filter(l => l.rarete === 'MR');
    const lr = lignes.filter(l => l.rarete !== 'MR' && CH[l.id]?.r === 'M');
    bannieres.push({ serie: b.series, mr: mr.map(l => l.carte), meilleure: lignes[0] || null, meilleureLR: lr[0] || null, meilleureMR: mr[0] || null, cartes: lignes });
    log(`souvenirs ${b.series} : MR ${mr.map(l => `${l.carte} ${l.gain ?? 'hors limite'}`).join(', ') || 'aucune trouvee'} ; meilleure carte ${lignes[0]?.carte} (${lignes[0]?.gain})`);
  }
  bannieres.sort((x, y) => (y.meilleureLR?.gain ?? -1e9) - (x.meilleureLR?.gain ?? -1e9));
  out.souvenirs = { palier: LIM.rb, plafond: LIM.actif ? LIM.plafond : null, date: new Date().toISOString(), reference: baseTeam ? { s3: pct(base.s3) } : null, combats: BENCH.length, tauxMR: G.MEMORY_MR_RATE ?? 0.01, pity: 50, coutX10: 50, jours: G.MEMORY_DURATION ? Math.round(G.MEMORY_DURATION / 86400000) || 7 : 7, bannieres };
  if (!MB.length) log('souvenirs : aucune banniere Souvenirs dans ce moteur du jeu');
}
// ---------- 6. Invocation (5.70) : quelle banniere ouvrir et avec quoi payer ----------
// Toutes les bannieres ouvertes, normales ET Souvenirs (7 jours apres une Transcendance), mesurees contre les cartes que tu
// possedes VRAIMENT (apres une Transcendance, les anciens trios de dernier.json n'existent plus). Pour chaque carte vedette
// (LR, UR, MR des Souvenirs) : meilleur trio avec elle au niveau 99 (une etoile de plus si tu l'as deja), sous le plafond.
// Regles lues dans le moteur du jeu (pull / goldPull) : taux d'une banniere LR 0,4 %, UR 1 % par carte, moitie sur les vedettes ;
// Souvenirs : en plus la MR a 0,01 %. Pity +1 par x10 seulement, a 50 une LR vedette AU HASARD. Ticket LR : LR au hasard parmi toutes.
if (PARTS.includes('invocation')) {
  const invocationStarted=Date.now();
  const now = Date.now(), up = typeof G.BANNER_UP === 'number' ? G.BANNER_UP : 0.5, tauxMR = (G.MEMORY_MR_RATE ?? 0.01) / 100;
  const force = id => (CH[id].atk || 0) + (CH[id].def || 0) + (CH[id].hp || 0) / 10;
  const mine = [...new Set([...Object.keys(SAVE.owned || {}).filter(id=>Number(SAVE.owned[id])>0).map(Number), ...(SAVE.eveil?.cartes || []).map(Number)])].filter(id => CH[id] && ['M', 'L', 'E'].includes(CH[id].r));
  // Cartes de reference : trios du rapport Campagne natif, completes par tes cartes possedees les plus fortes.
  // La reference est ensuite entierement re-simulee avec le moteur actuel ; aucun score historique n'est reutilise.
  const pveGlobalReport=readJ(D('resultats',nomResultat('cauchemar3-global',LIM)));
  const pveGlobalFresh=!!pveGlobalReport&&pveGlobalReport.collection===collectionSignature(SAVE)&&pveGlobalReport.version===version&&
    pveGlobalReport.niveaux==='mixte'&&['MR','LR-X','LR'].every(x=>(pveGlobalReport.raretes||[]).includes(x))&&pveGlobalReport.modulesV2?.fingerprint===campaignProfile(SAVE);
  const pveMap=new Map();
  if(pveGlobalFresh)for(const row of Object.values(pveGlobalReport.meilleurs||{}).flat().filter(x=>Array.isArray(x.ids)&&x.ids.length===3)){
    const ids=row.ids.map(Number),key=ids.map(id=>baseCard(id)).sort((a,b)=>a-b).join(',');
    const diffs=Array.isArray(row.parDifficulte)?row.parDifficulte:[],score=diffs.length?diffs.reduce((n,x)=>n+(Number(x.troisEtoiles)||0),0)/diffs.length:Number(row.troisEtoiles)||0;
    if(!pveMap.has(key)||score>pveMap.get(key).score)pveMap.set(key,{ids,score});
  }
  const pveGlobalTeams=[...pveMap.values()].sort((a,b)=>b.score-a.score).slice(0,5).map((x,i)=>({...x,rank:i+1}));
  const pvpGlobalReport = readJ(D('resultats','optimisation-arena-global.json'));
  const pvpGlobalFresh = !!pvpGlobalReport && pvpGlobalReport.version===version && !!pvpGlobalReport.worldArena && pvpGlobalReport.rosterMode==='global' && Array.isArray(pvpGlobalReport.podium);
  const pvpGlobalTeams = pvpGlobalFresh ? pvpGlobalReport.podium.slice(0,20).map((row,i)=>({rank:i+1,ids:(row.t||[]).map(x=>Number(x.id)).filter(id=>CH[id]),score:Number(row.score??row.points??row.value)||0})).filter(x=>x.ids.length===3) : [];
  const pveRanks = globalCardRanks(pveGlobalTeams, G), pvpRanks = globalCardRanks(pvpGlobalTeams, G);
  const strategicMine = mine.filter(id=>['MR','LR-X','LR'].includes(classeRarete(CH[id])));
  const supportMine = mine.filter(id=>!['MR','LR-X','LR'].includes(classeRarete(CH[id]))).sort((a,b)=>force(b)-force(a)).slice(0,12);
  // Toutes les MR/LR-X/LR possedees restent candidates comme partenaires : pas de plafond arbitraire a 18 cartes.
  const ref = [...new Set([...strategicMine, ...NATIVE_TEAMS.flat(), ...supportMine])].filter(id=>mine.includes(id)||Number(SAVE.owned?.[id])>0).sort((a,b)=>Number(isAwakened(b)||classeRarete(CH[b])==='LR-X')-Number(isAwakened(a)||classeRarete(CH[a])==='LR-X')).filter((id,i,a)=>a.findIndex(x=>baseCard(x)===baseCard(id))===i);
  const refByBase=new Map(ref.map(id=>[baseCard(id),id]));
  const seedSources=[...NATIVE_TEAMS,...pveGlobalTeams.map(x=>x.ids),...pvpGlobalTeams.map(x=>x.ids)];
  const seedTeams=[],seedKeys=new Set();
  for(const source of seedSources){
    if(!Array.isArray(source)||source.length!==3)continue;
    const team=source.map(id=>refByBase.get(baseCard(Number(id)))).filter(id=>id!=null);
    if(team.length!==3||new Set(team.map(baseCard)).size!==3)continue;
    const key=team.map(baseCard).sort((a,b)=>a-b).join(',');
    if(!seedKeys.has(key)){seedKeys.add(key);seedTeams.push(team);}
  }
  const searchMode=arg('invocation-search','quick')==='exhaustive'?'exhaustive':'quick';
  const quick=searchMode==='quick',budgetQuick=quickBannerBudget;
  const bench=quick?quickPanel(BENCH,budgetQuick.fights):BENCH;
  const opening=quick?quickPanel(QUICK,12):QUICK;
  const previewRoster=ref.slice().sort((a,b)=>force(b)-force(a)||a-b);
  const lv99 = id => classeRarete(CH[id]) === 'LR-X' || isAwakened(id) ? 100 : EV.niveauMax(id), mk99 = (ids, o = {}) => ids.map(id => ({ ...mk([id], { ...o, lv: { ...(o.lv||{}), [id]: o.lv?.[id] ?? lv99(id) } })[0], ...(classeRarete(CH[id]) === 'LR-X' ? { awakened: true, lv: 100 } : {}) }));
  const {valid,scenes}=await import('./lib/v2search/search.mjs');
  const {optimizeEquipment}=await import('./lib/campaign.mjs');
  const inventoryKnown=Array.isArray(SAVE.gear?.items);
  const fullStock=inventoryKnown?G.gearState(structuredClone(SAVE)).items.map(m=>({...m,stockId:m.uid})):[];
  // Bound the quick pass to the strongest local modules; keep physical copies for legal loadouts.
  const stock=quick?fullStock.slice().sort((a,b)=>(b.r??0)-(a.r??0)||(b.lv??0)-(a.lv??0)).slice(0,budgetQuick.gear):fullStock;
  const panelAll=scenes(G,{mode:'arena',cap:LIM.plafond}).filter(x=>valid(G,x.team,LIM.plafond,true));
  const regularEnemies=Array.from({length:Math.min(quick?6:12,panelAll.length)},(_,i)=>panelAll[Math.floor((i+.5)*panelAll.length/Math.min(quick?6:12,panelAll.length))]);
  // The old quick panel sampled only six zero-star opponents. Include a clearly labelled
  // stronger synthetic scenario for the same legal opponents, shared by every candidate.
  const enemies=regularEnemies.flatMap(e=>[e,{...e,team:e.team.map(c=>({...c,stars:7}))}]);
  const allRaids=(G.RAIDS||[]).map(r=>r.id),raidIds=quick?quickPanel(allRaids,2):allRaids;
  const partnerPool=Object.values(CH).filter(c=>c.r==='M'&&!c.prototype).sort((a,b)=>force(b.id)-force(a.id)||a.id-b.id);
  // Fixed partners from a separate neutral roster, never the player's own tested cards.
  const raidPartners=[];const partnerBases=new Set();
  for(const c of partnerPool){if(ref.some(id=>baseCard(id)===baseCard(c.id))||partnerBases.has(baseCard(c.id)))continue;
    partnerBases.add(baseCard(c.id));raidPartners.push({id:c.id,lv:99,stars:0,g:[]});if(raidPartners.length===6)break;}
  const raidReady=raidPartners.length===6&&raidIds.length>0;
  const journal=ouvrirJournal(D('data','journal-invocation-native.jsonl'));
  const hash=createHash('sha256');for(const file of ['auto.mjs','worker.mjs','v2search/search.mjs','v2search/tower.mjs','v2search/raid.mjs','v2search/raid-strategy.mjs'])hash.update(readFileSync(new URL('./lib/'+file,import.meta.url)));
  const stamp=hash.update(JSON.stringify([version,optimizationProfile(SAVE),LIM.plafond])).digest('hex');
  // Full card checkpoints include the selection algorithm, exact partner roster and scenarios.
  const manifest=JSON.parse(readFileSync(engineDir(version)+'/manifest.json','utf8'));
  const observedRows=readJ(D('data','combats-observes.json'))||[];
  const observationsByMode=Object.fromEntries(['campaign','arena','tower','raid'].map(mode=>{const x=observedModel(observedRows,manifest.dom,mode);x.priorMap=new Map(x.signals.map(s=>[s.key,s.residual]));return [mode,x]}));
  const observations=observationsByMode.campaign;
  const resultStamp=createHash('sha256').update(stamp).update(JSON.stringify(Object.values(observationsByMode).map(x=>x.signals))).update(readFileSync(new URL(import.meta.url))).update(readFileSync(new URL('./lib/invocation.mjs',import.meta.url))).update(readFileSync(new URL('./lib/banner-quick.mjs',import.meta.url))).update(readFileSync(new URL('./lib/banner-roster.mjs',import.meta.url))).update(JSON.stringify([ref,seedTeams,BENCH,enemies,raidIds,raidPartners,searchMode])).digest('hex');
  const checkpoints=ouvrirJournal(D('data','journal-invocation-cartes.jsonl'));
  const {fitTeams,predictTeam,remember}=await import('./lib/team-memory.mjs');
  const {readMemory,writeMemory}=await import('./lib/team-memory-store.mjs');
  const memoryPath=D('data','invocation-memory-'+resultStamp+'.json');
  let memories=readMemory(memoryPath,stamp,resultStamp);
  const knownModels=new Map();
  let resumedCards=0;
  let reused=0,simulated=0;
  const runCached=async jobs=>{
    const rows=[],pending=[],positions=[],keys=[];
    for(const [i,j] of jobs.entries()){
      const key=h53(stamp+JSON.stringify(j));let hit;
      try{hit=JSON.parse(journal.get(key))}catch{}
      if(hit&&Object.keys(hit).length&&Object.values(hit).every(Number.isFinite)){rows[i]=hit;reused++;}
      else{pending.push(j);positions.push(i);keys.push(key);}
    }
    if(pending.length){const fresh=await pool.runAll(pending,W,{},4);fresh.forEach((v,i)=>{rows[positions[i]]=v;journal.set(keys[i],JSON.stringify(v));});simulated+=pending.length;journal.flush();}
    return rows;
  };
  const legal=(t,pvp)=>valid(G,t,LIM.plafond,pvp);
  const build=(ids,o)=>{
    const plan=G.linkPlan(ids,SAVE.lk||{});
    return mk99(ids,o).map(c=>({...c,base:baseCard(c.id),slots:G.gearSlots(!!c.awakened),lk:(plan.kept[c.id]||[]).map(G.linkKey),g:[]}));
  };
  const measure=async(teams,mode,stage='screen')=>{
    const rows=[];
    for(let i=0;i<teams.length;i+=24){
      const chunk=teams.slice(i,i+24), full=stage==='holdout'||stage==='select';
      const fights=full?bench:stage==='screen'?opening.filter((_,k)=>k%4===0):opening;
      const panel=full?enemies:stage==='screen'?enemies.filter((_,k)=>k%8===0||k%8===5):enemies.filter((_,k)=>k%4===0||k%4===3);
      const {count,seed}=invocationStage(stage);
      const seeds=Array.from({length:count},(_,k)=>seed+k*7919);
      const jobs=chunk.flatMap(team=>mode==='pvp'?panel.map(e=>({type:'coachDuel',team,enemy:e.team,seeds})):
        mode==='tower'?[{type:'invocationTower',team,seeds}]:
        mode==='raid'?raidIds.map(raid=>({type:'invocationRaid',team,raid,seeds,partners:raidPartners})):
        fights.map(f=>({type:'v2auto',team,f,count,seed:seeds[0]})));
      if(!jobs.length)throw Error('Panel de validation absent');
      const results=await runCached(jobs), n=jobs.length/chunk.length;
      for(let j=0;j<chunk.length;j++){
        const r=results.slice(j*n,(j+1)*n);
        const value=r.reduce((s,x)=>s+(mode==='tower'?x.floors:mode==='pve'?x.points:x.win),0)/(n*count);
        const wins=mode==='pve'?r.reduce((s,x)=>s+x.wins,0)/(n*count):value;
        rows.push({t:chunk[j],v:value,s3:value,s2:wins});
      }
    }
    return rows;
  };
  // Multi-stage evaluation; all legal candidates enter screening, a bounded shortlist is refined.
  const adaptStats={screened:0,refined:0,tuned:0,selected:0,validated:0,learned:0};
  const meilleurMode=async(trios,o,mode)=>{
    const pvp=mode==='pvp',memoryMode=mode==='pve'?'campaign':pvp?'arena':mode;let ranked=[],proposed=[],batch=[];
    if(!knownModels.has(memoryMode))knownModels.set(memoryMode,fitTeams(memories,memoryMode));
    const model=knownModels.get(memoryMode),realModel=observationsByMode[memoryMode];
    if(pvp&&!enemies.length||mode==='raid'&&!raidReady)return null;
    const flush=async()=>{
      if(!batch.length)return;
      adaptStats.screened+=batch.length;
      const rows=await measure(batch,mode,'screen');
      ranked=retainCandidates(ranked,rows,16);
      if(model.size||realModel?.signals.length)proposed=[...proposed,...rows.map(r=>({...r,prior:predictTeam(model,r.t)+observedPrior(realModel,r.t)}))].sort((a,b)=>b.prior-a.prior||b.v-a.v).slice(0,12);
      batch=[];
    };
    for(const ids of trios()){
      if(mode==='raid'&&ids.some(id=>partnerBases.has(baseCard(id))))continue;
      const t=build(ids,o);if(!legal(t,pvp))continue;
      batch.push(t);if(batch.length>=24)await flush();
    }
    await flush();if(!ranked.length)return null;
    const shortlist=memoryShortlist(ranked,proposed);
    adaptStats.learned+=shortlist.filter(r=>!ranked.some(x=>JSON.stringify(x.t)===JSON.stringify(r.t))).length;
    adaptStats.refined+=shortlist.length;
    const refined=await measure(shortlist.map(r=>r.t),mode,'refine');
    ranked=retainCandidates([],refined,quick?budgetQuick.finalists:3);
    const record={mode:memoryMode,context:createHash('sha256').update(JSON.stringify(refined.map(r=>r.t))).digest('hex'),date:Date.now(),rows:refined.map(r=>({score:r.v,team:r.t}))};
    if(!quick&&refined.length>=2){memories=remember(memories,record);writeMemory(memoryPath,stamp,resultStamp,record);knownModels.delete(memoryMode);}
    const finals=[];
    for(const row of ranked){
      adaptStats.tuned++;
      const options={slots:c=>c.slots,valid:t=>legal(t,pvp),evaluate:ts=>measure(ts,mode,'tune'),compare:(a,b)=>b.v-a.v};
      const tuned=await optimizeEquipment(row.t,stock,options);
      // A second pass starts from the first legal assignment; swapped module configurations
      // still compete on selection draws before the independent holdout.
      const refinedGear=quick?tuned:await optimizeEquipment(tuned.team,stock,options);
      finals.push(row.t,tuned.team,refinedGear.team);
    }
    const unique=[...new Map(finals.map(t=>[JSON.stringify(t),t])).values()];
    adaptStats.selected+=unique.length;
    const winner=retainCandidates([],await measure(unique,mode,'select'),1)[0];
    if(!winner)return null;
    // Do not pick the winner using the holdout itself.
    adaptStats.validated++;
    return (await measure([winner.t],mode,'holdout'))[0]??null;
  };
  const meilleur=async(trios,o,arenaTrios=trios)=>{
    const pve=await meilleurMode(trios,o,'pve'),pvp=await meilleurMode(arenaTrios,o,'pvp');
    const tower=await meilleurMode(trios,o,'tower'),raid=await meilleurMode(trios,o,'raid');
    return pve?{...pve,t:pve.t.map(c=>c.id),pvp:pvp?.v??null,tower:tower?.v??null,raid:raid?.v??null,details:{pve,pvp,tower,raid}}:null;
  };
  const S1 = { ...SAVE, rb: { ...(SAVE.rb || {}) } }, ouvSouv = b => { try { return !!SAVE.rb?.at && typeof G.memoryBannerOpen === 'function' && G.memoryBannerOpen(S1, now, b); } catch { return false; } };
  const ouvNorm = b => { try { return typeof G.bannersOpen === 'function' ? !!G.bannersOpen(now, b) : b.until > now && (b.opens || b.from || 0) <= now; } catch { return false; } };
  const openBanners=[];
  for(const b of G.BANNERS || []){
    const norm=ouvNorm(b),souv=ouvSouv(b); if(!norm&&!souv)continue;
    const roster=bannerRoster(G,b,now,{memory:souv,quick});
    openBanners.push({b,norm,souv,lr:roster.lr,available:roster.available,pools:browseBannerPools(roster,quick)});
  }
  const activeCount=new Set(openBanners.flatMap(({pools})=>pools.flatMap(([ids])=>ids.filter(id=>CH[id])))).size;
  const quickBase=searchMode==='quick'?sampleInvocationTrios(previewRoster,baseCard,okT,null,budgetQuick.base,seedTeams):null;
  // Apply role limits BEFORE the bounded sample is filled, not after.
  const arenaSeedTeams=[...pvpGlobalTeams.map(x=>x.ids.map(id=>refByBase.get(baseCard(id)))).filter(t=>t.every(Number.isSafeInteger)),...seedTeams];
  const sampleArena=(target,limit)=>sampleInvocationTrios(previewRoster,baseCard,t=>okT(t)&&!G.pvpRoleOver(t),target,limit,arenaSeedTeams);
  const arenaBase=quick?sampleArena(null,budgetQuick.base):null;
  const tri=()=>quickBase||legalInvocationTrios(ref,baseCard,okT);
  let triCount=0;for(const t of tri())if(t.length===3)triCount++;
  log('invocation · recherche '+(searchMode==='quick'?'bornée':'exhaustive')+' · '+ref.length+' partenaires · '+(searchMode==='quick'?budgetQuick.base+' trios de référence / '+budgetQuick.perCard+' par carte, bannières ouvertes seulement':triCount+' trios légaux'));
  log('Bannières · référence · '+activeCount+' cartes à comparer');
  const base=(await meilleur(tri,undefined,()=>arenaBase||tri()))||{t:null,v:null,pvp:null,tower:null,raid:null,s2:null,s3:null};
  log('invocation · référence de collection mesurée');
  const vu = new Map();
  const activeStarted=Date.now();
  let cardsEvaluated=0, measuredActive=true;
  const status=()=>log('Bannières · cartes '+cardsEvaluated+'/'+activeCount+' · '+(Date.now()-activeStarted)+' ms · '+resumedCards+' reprises');
  status();
  const finishValue=(id,result)=>{
    cardsEvaluated++;
    if(measuredActive)status();
    if(cardsEvaluated===1||cardsEvaluated%10===0)log('invocation · '+cardsEvaluated+' cartes évaluées · dernière : '+nom(id));
    return result;
  };
  const valeur = async id => {
    if (vu.has(id)) return vu.get(id);
    const checkpointKey=h53(resultStamp+':card:'+id);
    try{const saved=JSON.parse(checkpoints.get(checkpointKey));if(saved?.id===id&&saved.result&&typeof saved.result.possedee==='boolean'){resumedCards++;vu.set(id,saved.result);return finishValue(id,saved.result);}}catch{}
    const baseId = baseCard(id), rankPve = pveRanks.get(baseId) ?? null, rankPvp = pvpRanks.get(baseId) ?? null;
    const quickCard=searchMode==='quick'?sampleInvocationTrios(previewRoster,baseCard,okT,id,budgetQuick.perCard,seedTeams):null;
    const cand = () => quickCard||legalInvocationTrios(ref,baseCard,okT,id);
    let r, immediate=null, evolved=null;
    if(classeRarete(CH[id])==='LR-X'&&!isAwakened(id)&&!(Number(SAVE.owned?.[id])>0)){
      // A projected awakened form is not an acquisition or a free upgrade.
      const x=await meilleur(cand,{stars:{[id]:7},awakened:{[id]:true},lv:{[id]:100}});
      const g=invocationGains(base,x);
      r={possedee:possede(id),duplicate:false,projectionOnly:true,projection:g,eveilPossible:false,gain:null,gainPve:null,gainPvp:null,gainTour:null,gainRaid:null};
      vu.set(id,r);checkpoints.set(checkpointKey,JSON.stringify({id,result:r}));checkpoints.flush();return finishValue(id,r);
    }
    if (possede(id)) {
      const rarete = classeRarete(CH[id]), currentStars = Math.max(0,...mine.filter(x=>baseCard(x)===baseCard(id)).map(stOf)), planDup = nextDuplicatePlan(currentStars, rarete, isAwakened(id));
      const possibles = cand;
      let star = null, awake = null;
      if (planDup.starGain > 0) star = await meilleur(possibles, { stars: { [id]: planDup.nextStars } });
      if (planDup.awakeningPathPossible) awake = await meilleur(possibles, { stars: { [id]: 7 }, awakened: { [id]: true }, lv: { [id]: 100 } });
      immediate=star;evolved=awake;
      const gainDup = star ? +(100*(star.v-base.v)).toFixed(1) : null, gainAwake = awake ? +(100*(awake.v-base.v)).toFixed(1) : null;
      const gain = gainDup ?? null;
      const best = planDup.copiesToSeven <= 1 && awake && (!star || awake.v>star.v) ? awake : star;
      r = { possedee:true, duplicate:true, currentStars:planDup.currentStars, nextStars:planDup.nextStars, copiesToSeven:planDup.copiesToSeven,
        evolution:planDup.alreadyAwakened?(planDup.starGain?'LR-X déjà éveillée · +1 étoile ('+planDup.nextStars+'/7)':'LR-X déjà éveillée'):planDup.awakeningPathPossible?(planDup.copiesToSeven===0?'7★ : éveil LR-X possible':planDup.copiesToSeven+' copie(s) pour 7★ puis éveil LR-X possible'):planDup.starGain?('+1 étoile ('+planDup.nextStars+'/7)'):'7★ atteint',
        eveilPossible:planDup.awakeningPathPossible, gainDoublon:gainDup, gainEveil:gainAwake, s3:best?pct(best.s3):null,
        gainPve:Number.isFinite(gain)?gain:null, gainPvp:star?.pvp!=null&&base.pvp!=null?+(100*(star.pvp-base.pvp)).toFixed(1):null, gainEveilPvp:awake?.pvp!=null&&base.pvp!=null?+(100*(awake.pvp-base.pvp)).toFixed(1):null, gain:Number.isFinite(gain)?gain:null,
        pveRank:rankPve,pveLabel:rankPve?'Top '+rankPve+' PVE global':pveGlobalFresh?'Hors du top 5 PVE global':'Analyse PVE globale à lancer',
        pvpRank:rankPvp,pvpLabel:rankPvp?'Compo mondiale #'+rankPvp:pvpGlobalFresh?'Hors du classement PVP global mesuré':'Analyse PVP globale à lancer' };
    } else {
      const arenaCard=quick?sampleArena(id,budgetQuick.perCard):null;
      const x = await meilleur(cand,undefined,()=>arenaCard||cand()); immediate=x; const gainPve = x ? +(100*(x.v-base.v)).toFixed(1) : null;
      r = { possedee:false, duplicate:false, s3:x?pct(x.s3):null, gainPve, gainPvp:x?.pvp!=null&&base.pvp!=null?+(100*(x.pvp-base.pvp)).toFixed(1):null, gain:gainPve,
        pveRank:rankPve,pveLabel:rankPve?'Top '+rankPve+' PVE global':pveGlobalFresh?'Hors du top 5 PVE global':'Analyse PVE globale à lancer',
        pvpRank:rankPvp,pvpLabel:rankPvp?'Compo mondiale #'+rankPvp:pvpGlobalFresh?'Hors du classement PVP global mesuré':'Analyse PVP globale à lancer',
        scorePvp:pvpGlobalTeams.find(t=>t.ids.some(x=>(baseCard(x))===baseId))?.score??null };
    }
    Object.assign(r,invocationGains(base,immediate));
    if(evolved){const g=invocationGains(base,evolved);r.gainEveil=g.gainPve;r.gainEveilPvp=g.gainPvp;r.gainEveilTour=g.gainTour;r.gainEveilRaid=g.gainRaid;}
    if(r.possedee&&r.currentStars===7)Object.assign(r,invocationGains(base,base));
    r.gain=invocationUtility(r);
    r.pveGlobalFresh=pveGlobalFresh;r.pvpGlobalFresh=pvpGlobalFresh;
    if(immediate?.details)r.validatedTeams=Object.fromEntries(Object.entries(immediate.details).filter(([,v])=>v?.t).map(([k,v])=>[k,{t:v.t,v:v.v}]));
    vu.set(id,r);checkpoints.set(checkpointKey,JSON.stringify({id,result:r}));checkpoints.flush();return finishValue(id,r);
  };
  const bannieres=[];
  for(const {b,norm,souv,lr,pools,available} of openBanners){
    const cartes = [];
    for (const [ids,rar] of pools){
      const p1=(rar==='LR'?0.004*up:rar==='UR'?0.01*up:tauxMR)/Math.max(1,ids.length);
      for(const id of ids)if(CH[id])cartes.push({id,carte:nom(id),rarete:rar,chanceX10:+(100*(1-(1-p1)**10)).toFixed(3),...(await valeur(id))});
    }
    cartes.sort((x, y) => (y.gain ?? -99) - (x.gain ?? -99) || (x.pveRank ?? 999) - (y.pveRank ?? 999) || (x.pvpRank ?? 999) - (y.pvpRank ?? 999));
    const valuation=bannerValue(cartes,lr,false);
    const garantie=valuation.guarantee,parX10=valuation.expected;
    // The exported game pool is known, but its exact draw distribution is not yet verified.
    let pityMax=null;try{const p=G.pityMax?.(b);if(Number.isSafeInteger(p)&&p>0)pityMax=p;}catch{}
    const meilleurGain=Math.max(0,...cartes.map(c=>c.gain??0));
    const verdict = !available?'Liste des cartes non vérifiée':!inventoryKnown||!base.t||base.pvp==null||!valuation.complete?'Mesure incomplète':meilleurGain<=3?'Peu rentable':'À considérer';
    bannieres.push({serie:b.series,index:(G.BANNERS||[]).indexOf(b),rosterAvailable:available,souvenir:souv&&!norm,souvenirAussi:souv&&norm,fin:b.until||null,garantie,parX10,meilleurGain,verdict,pityMax,probabilitesVerifiees:false,meilleure:cartes[0]||null,cartes});
    log(`invocation ${souv && !norm ? 'Souvenirs ' : ''}${b.series} : ${cartes[0]?.carte} (${cartes[0]?.gain}), garantie indicative ${garantie??'non mesurée'}, taux à vérifier`);
  }
  measuredActive=false;
  log(quick?'Bannières · enregistrement':'Bannières · analyse du catalogue');
  bannieres.sort((x,y)=>(y.parX10??-1)-(x.parX10??-1)||y.meilleurGain-x.meilleurGain||(y.garantie??-1)-(x.garantie??-1));
  if(quick){
    const summary={scope:'active-banners',searchRevision:4,searchMode,searchBudget:budgetQuick,elapsedMs:Date.now()-invocationStarted,version,date:new Date().toISOString(),palier:LIM.rb,
      nativePaired:true,profile:optimizationProfile(SAVE),inventoryKnown,collection:collectionSignature(SAVE),bruit:3,partenaires:ref.length,
      combats:bench.length,compositionsTestees:triCount,simulationsReutilisees:reused,simulationsNouvelles:simulated,resumedCards,
      arenaPanelSize:enemies.length,modes:{arene:base.pvp},reference:base.t?{s3:pct(base.s3),s2:pct(base.s2),source:'kitsuv2-auto',origine:NATIVE_TEAMS.length?'campagne':'simulation-collection'}:{source:'indisponible'},
      bannieres,ticketLR:null};
    checkpoints.flush();journal.flush();
    ecrire('conseils-invocation-rapide.json',{invocation:summary});
    log('Conseil bannières prêt · '+bannieres.length+' bannières ouvertes · '+cardsEvaluated+' cartes traitées');
    if(PARTS.every(p=>p==='invocation')){await pool.close();process.exit(0);}
  } else {
  // Ticket LR : une LR au hasard parmi toutes celles qu'on peut obtenir (l'interface du jeu n'en propose pas d'autre).
  const toutes = Object.values(CH).filter(c => c.r === 'M' && !c.awakenX && !c.memoryExclusive && !c.raidExclusive && c.appearanceRarity !== 'MR' && c.appearanceRarity !== 'LR-X' && (() => { try { return typeof G.obtainable !== 'function' || G.obtainable(c, now); } catch { return true; } })());
  const tl = []; for (const c of toutes) tl.push({ id: c.id, carte: c.n, ...(await valeur(c.id)) });
  const utiles = tl.filter(x => (x.gain ?? 0) > 3 || (x.gainEveil ?? 0) > 3).sort((a, b) => Math.max(b.gain ?? 0, b.gainEveil ?? 0) - Math.max(a.gain ?? 0, a.gainEveil ?? 0));
  const ticketLR = { lr: tl.length, moyenne: +(tl.reduce((a, x) => a + Math.max(0, x.gain ?? 0), 0) / Math.max(1, tl.length)).toFixed(2), utiles: utiles.map(({ id, carte, gain, possedee, evolution, copiesToSeven, gainEveil }) => ({ id, carte, gain, possedee, evolution, copiesToSeven, gainEveil })) };
  log(`invocation : ticket LR, ${tl.length} LR, gain moyen ${ticketLR.moyenne}, ${utiles.length} utiles`);
  // Catalogue outside the currently available banners, including non-summonable variants.
  const remaining=catalogueProgress(Object.values(CH),vu,classeRarete).pending;
  const budget=Math.max(1,Math.min(5000,Number(arg('catalogue-lot',5000))||5000));
  log('Catalogue MR/LR-X/LR : '+Math.min(budget,remaining.length)+' cartes complémentaires à traiter sur '+remaining.length);
  for(const [i,id] of remaining.slice(0,budget).entries()){
    await valeur(id);if(i%50===0||i===Math.min(budget,remaining.length)-1)log('Catalogue MR/LR-X/LR : '+(i+1)+'/'+remaining.length+' cartes complémentaires');
  }
  const catalogue=invocationCatalogue(Object.values(CH),vu,classeRarete,possede,baseCard);
  const coverage=catalogueProgress(Object.values(CH),vu,classeRarete);
  // Controlled ablations on exact legal, validated trios. No invented stock or drop costs.
  const moduleComparisons=[],synergyComparisons=[];
  const modeKey={pve:'gainPve',pvp:'gainPvp',tower:'gainTour',raid:'gainRaid'};
  const deltaFor=(mode,a,b)=>moduleDelta(mode,a,b);
  for(const [mode,key] of Object.entries(modeKey)){
    const row=base.details?.[mode];if(!row?.t)continue;
    const legalMode=t=>legal(t,mode==='pvp');
    const t=row.t,original=row.v;
    const changes=[];
    const gearAt=(i,j,item)=>t.map((x,k)=>k===i?{...x,g:j===x.g.length?[...x.g,item]:item==null?x.g.filter((_,s)=>s!==j):x.g.map((m,s)=>s===j?item:m)}:x);
    for(const [i,x] of t.entries())for(const [j,m] of x.g.entries()){
      const removed=gearAt(i,j,null);
      if(legalMode(removed))changes.push({type:'impact',label:'Retirer '+(m.name||m.id),id:m.id,card:x.id,from:m.lv,to:null,grade:m.r,t:removed});
      const next=Math.min(G.gearLvMax(m.r),m.lv+1);
      if(next>m.lv){const upgraded=gearAt(i,j,{...m,lv:next});if(legalMode(upgraded))changes.push({type:'upgrade',label:'Améliorer '+(m.name||m.id),id:m.id,card:x.id,from:m.lv,to:next,grade:m.r,t:upgraded});}
    }
    const farm=[];
    if(inventoryKnown)for(const m of (G.GEAR||[]).filter(m=>m.on&&!stock.some(x=>x.id===m.id))){
      for(const [i,x] of t.entries())for(let j=0;j<=x.g.length&&j<x.slots;j++){
        const next=gearAt(i,j,{id:m.id,name:m.name,r:1,lv:0});
        if(legalMode(next))farm.push({type:'farm',label:'Obtenir '+(m.name||m.id),id:m.id,card:x.id,from:null,to:0,grade:1,t:next});
      }
    }
    // Screen every legal placement; at most six distinct new modules are validated.
    let topFarm=[];
    for(let i=0;i<farm.length;i+=24){
      const batch=farm.slice(i,i+24),scores=await measure(batch.map(x=>x.t),mode,'tune');
      const ranked=batch.map((x,j)=>({...x,v:scores[j]?.v})).filter(x=>Number.isFinite(x.v));
      const byId=new Map();
      for(const x of [...topFarm,...ranked].sort((a,b)=>b.v-a.v))if(!byId.has(x.id))byId.set(x.id,x);
      topFarm=[...byId.values()].slice(0,6);
    }
    const candidates=[...changes,...topFarm];
    const measured=await measure(candidates.map(x=>x.t),mode,'holdout');
    for(const [i,x] of candidates.entries()){
      const v=measured[i]?.v,delta=deltaFor(mode,original,v);if(delta==null)continue;
      moduleComparisons.push({key:[mode,x.type,x.id,x.card,i].join(':'),mode,type:x.type,label:x.label,id:x.id,card:x.card,grade:x.grade,from:x.from,to:x.to,before:original,after:v,gains:{[key]:delta},impact:x.type==='impact'?-delta:null,conditional:x.type!=='impact',cost:nativeModuleCost(G,x)});
    }
    // Measure each enabled collective while keeping all three cards and their modules identical.
    const topCard=[...vu.entries()].filter(([,v])=>!v.possedee&&Number.isFinite(v[key])&&v[key]>(mode==='tower'?12:3)&&v.validatedTeams?.[mode]).sort((a,b)=>b[1][key]-a[1][key])[0];
    const references=[{id:null,t, v:original},...(topCard?[{id:topCard[0],...topCard[1].validatedTeams[mode]}]:[])];
    for(const ref of references){
      const keys=[...new Set(ref.t.flatMap(x=>x.lk||[]))].slice(0,18);
      const candidates=keys.map(k=>({k,t:ref.t.map(x=>({...x,lk:(x.lk||[]).filter(y=>y!==k)}))})).filter(x=>{
        if(!legalMode(x.t))return false;
        // The native planner may fill a vacant collective slot automatically.
        // Do not attribute a replacement collective's effect to removing this one.
        const plan=G.linkPlan(x.t.map(c=>c.id),Object.fromEntries(x.t.map(c=>[c.id,c.lk]))).kept;
        return x.t.every(c=>JSON.stringify((plan[c.id]||[]).map(G.linkKey).sort())===JSON.stringify([...c.lk].sort()));
      });
      const ablations=await measure(candidates.map(x=>x.t),mode,'holdout');
      for(const [i,x] of candidates.entries()){
        const delta=deltaFor(mode,ablations[i]?.v,ref.v);
        if(delta==null||delta<=(mode==='tower'?4:1))continue;
        synergyComparisons.push({mode,key:x.k,card:ref.id,ids:ref.t.map(c=>c.id),gain:delta,before:ablations[i].v,after:ref.v});
      }
    }
  }
  moduleComparisons.sort((a,b)=>(b.impact??b.gains[modeKey[b.mode]])-(a.impact??a.gains[modeKey[a.mode]]));
  synergyComparisons.sort((a,b)=>b.gain/(b.mode==='tower'?4:1)-a.gain/(a.mode==='tower'?4:1));
  const snapshotFile=D('data','invocation-catalogue-'+optimizationProfile(SAVE)+'.json');
  const oldSnapshot=readJ(snapshotFile);
  const scenario=createHash('sha256').update(JSON.stringify([ref,BENCH,enemies,raidIds,raidPartners,searchMode,invocationStage('holdout')])).digest('hex');
  const snapshot={profile:optimizationProfile(SAVE),version,catalogue,scenario,modes:{campagne:base.v,arene:base.pvp,tour:base.tower,raid:base.raid}};
  const regression=oldSnapshot?.version!==version?regressionReport(oldSnapshot,snapshot):oldSnapshot?.regression||{comparable:false,changes:[]};
  const metaChanges=catalogueChanges(oldSnapshot,snapshot)||oldSnapshot?.metaChanges||null;
  mkdirSync(D('data'),{recursive:true});writeFileSync(snapshotFile+'.new',JSON.stringify({...snapshot,metaChanges,regression}));renameSync(snapshotFile+'.new',snapshotFile);
  checkpoints.flush();
  journal.flush();
  out.invocation = { catalogue, coverage, metaChanges, regression, searchRevision:4, searchMode, searchBudget:searchMode==='quick'?{base:320,perCard:64}:null, resumedCards, adaptStats, moduleComparisons, synergyComparisons, observedTraining:observations.n, observedModes:Object.fromEntries(Object.entries(observationsByMode).map(([k,v])=>[k,v.n])), date: new Date().toISOString(), version, palier: LIM.rb, plafond: LIM.actif ? LIM.plafond : null, combats: BENCH.length, inventoryKnown, nativePaired:true, profile:optimizationProfile(SAVE), bruit: 3, partenaires: ref.length, compositionsTestees: triCount, simulationsReutilisees:reused, simulationsNouvelles:simulated, arenaPanelSize:enemies.length,raidScenario:raidReady?'partenaires simulés fixes':'indisponible', modes:{campagne:base.v,arene:base.pvp,tour:base.tower,raid:base.raid}, souvenirsInconnus: !!(LIM.rb && !SAVE.rb?.at),
    reference: base.t ? { s3: pct(base.s3), s2: pct(base.s2), source: 'kitsuv2-auto', origine: NATIVE_TEAMS.length ? 'campagne' : 'simulation-collection' } : { source: 'indisponible' }, collection: collectionSignature(SAVE), bannieres, ticketLR };
  }
}
// Ne jamais fusionner des recommandations calculées sur une ancienne collection.
let ancien = {}; try { ancien = readJ(D('resultats', 'conseils-ia.json')) || {}; } catch {}
if (ancien.collection !== out.collection || ancien.version !== version) ancien = {};
delete ancien.equipes;delete ancien.duos;
// L'ancien tableau de tirage est remplacé par le conseiller natif d'invocation.
if (!PARTS.includes('tirage') || !TEAMS.length) out.tirage = [];
if (PARTS.includes('marche') && (!SAVE.market || !TEAMS.length)) out.marche = null;
if (PARTS.includes('souvenirs') && !TEAMS.length) out.souvenirs = null;
ecrire('conseils-ia.json', { ...ancien, ...out });
log('termine, resultats dans resultats/conseils-ia.json'); await pool.close(); process.exit(0);
