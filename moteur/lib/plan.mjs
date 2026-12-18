import { optimizationProfile } from './campaign.mjs';
import { strategicRoadmap } from './lib-roadmap.mjs';
import {goalOf,modeWeight,objectiveScore,goalBanner,underratedCards} from './strategie.mjs';
// Plan d'XP et de banniere unique (5.21) : quelle carte monter au niveau 99, et quelle banniere vaut tes gemmes,
// en pesant TOUS les modes selon l'objectif « modele parfait » : 3 etoiles partout en Campagne Cauchemar N/D/E,
// etage max en Tour, Arene a 100 %, Raid en bonus.
// Aucun combat simule ici : tout vient des resultats deja calcules (cauchemar3.json, tour.json, raid.json, conseils-ia.json)
// et, si le script prive est installe, de sa part (Tour exacte, Arene). Quelques millisecondes.
//
// Chaque mode donne un « % du parfait » :
//   Campagne : combats Cauchemar N/D/E surs a 3 etoiles (seuil du calcul) avec des trios dont les 3 cartes sont deja au 99 ;
//   Tour, Raid (et Arene en prive) : score du meilleur trio deja tout au 99, divise par le meilleur trio possible de ta collection.
// Score = moyenne ponderee (Campagne 1, Tour 1, Arene 1, Raid 1/2) des modes disponibles.
// Une « montee » = une carte (ou les 2-3 cartes qui ne servent qu'ensemble) a mettre au 99 ; points gagnes / XP = classement.

import { createHash } from 'node:crypto';
import { limitePuissance } from './puissance.mjs';

// Same collection fingerprint as the native KitsuV2 campaign engine.
export function collectionSignature(S) {
  if (!S?.owned) return null;
  return createHash('sha256').update(JSON.stringify([S.owned,S.lv,S.stars,S.lk,S.rb?.n,S.eveil,S.gear,S.lrx,S.cardAwakenings,S.puissance,S.pve?.stars])).digest('hex');
}
export const POIDS = { campagne: 1, tour: 1, arene: 1, raid: 0.5 };
const CAUCHEMAR = ['normal', 'difficile', 'extreme'];

const r1 = x => Math.round(10 * x) / 10;
const cle = ids => [...ids].sort((a, b) => a - b).join('-');

// Mode a partir d'une liste de trios notes ({ ids, v }), v plus grand = mieux.
export function modeTrios({ cle: k, nom, unite, source = 'public', trios, niveaux = '99', poids }, C) {
  const ok = (trios || []).filter(t => t.ids?.length === 3 && t.ids.every(C.possede) && C.accepte(t.ids) && Number.isFinite(t.v));
  if (!ok.length) return null;
  const max = Math.max(...ok.map(t => t.v));
  const tous99 = niveaux !== '99'; // calcul fait a tes niveaux : pas de gain de niveau a lire
  const dispo = M => ok.filter(t => t.ids.every(id => tous99 || C.au99(id) || M.has(id)));
  const meilleur = M => dispo(M).sort((a, b) => b.v - a.v)[0] || null;
  const b0 = meilleur(new Set()), now = b0 ? b0.v : 0;
  return {
    cle: k, nom, unite, source, poids: poids ?? POIDS[k] ?? 1, max: r1(max), now: r1(now), pct: max > 0 ? r1(100 * now / max) : 0,
    trio: b0?.ids || null,
    manques: tous99 ? [] : ok.map(t => t.ids.filter(id => !C.au99(id))).filter(m => m.length),
    gain(M) { const b = meilleur(M); const v = b ? Math.max(0, b.v - now) : 0; return { v: r1(v), pct: max > 0 ? 100 * v / max : 0, trio: v > 0 ? b.ids : null }; },
  };
}

// Campagne Cauchemar N/D/E : combat par combat (etages de cauchemar3.json).
export function modeCampagne(c3, C) {
  const e = c3?.etages; if (!e?.combats?.length || c3?.collection !== C.signature || c3?.niveaux !== '99') return null;
  const seuil = e.seuil ?? 60, tous99 = c3.niveaux !== '99';
  const diffs = (e.resume || []).map(r => r.difficulte);
  const viseDi = new Set(diffs.map((d, i) => CAUCHEMAR.includes(d) ? i : -1).filter(i => i >= 0));
  // Trios essayes sur chaque combat : colonne « autres » (5.21) ; avant, seulement le meilleur et celui du plan (approximatif).
  const iA = (e.colonnes || []).indexOf('autres'), approx = iA < 0 || !!e.conditionalLoadout;
  // Ancien format : le trio du script (tes 10 cartes les plus fortes, deja au 99 en general) sert de base « deja sur ».
  const iS = (e.colonnes || []).indexOf('script3e');
  const L = e.combats.filter(c => viseDi.has(c[1])).map(c => ({ di: c[1], base: iA < 0 && iS >= 0 && c[iS] >= seuil, l: (iA < 0 ? [[c[2], c[3]], [c[4], c[5]]] : c[iA] || []).filter(([t, p]) => t >= 0 && p >= seuil).map(([t]) => e.trios[t]).filter(t => t?.every(C.possede) && C.accepte(t)) }));
  if (!L.length) return null;
  const surAvec = M => L.map(f => f.base || f.l.some(t => t.every(id => tous99 || C.au99(id) || M.has(id))));
  const s0 = surAvec(new Set()), n0 = s0.filter(Boolean).length, total = L.length;
  const parDiff = M => { const s = surAvec(M); return CAUCHEMAR.map(d => { const di = diffs.indexOf(d); const idx = L.map((f, i) => f.di === di ? i : -1).filter(i => i >= 0); return { d, sur: idx.filter(i => s[i]).length, total: idx.length }; }); };
  const manques = []; if (!tous99) for (const f of L) for (const t of f.l) { const m = t.filter(id => !C.au99(id)); if (m.length) manques.push(m); }
  return {
    cle: 'campagne', nom: 'Campagne Cauchemar 3★', unite: 'combats', source: 'public', poids: POIDS.campagne, approx,
    max: total, now: n0, pct: r1(100 * n0 / total), detail: parDiff(new Set()), manques,
    gain(M) {
      const s = surAvec(M); let d = 0; for (let i = 0; i < s.length; i++) if (s[i] && !s0[i]) d++;
      if (!d) return { v: 0, pct: 0, trio: null };
      const avant = parDiff(new Set()), apres = parDiff(M);
      return { v: d, pct: 100 * d / total, trio: null, parDiff: apres.map((x, i) => ({ d: x.d, plus: x.sur - avant[i].sur })).filter(x => x.plus > 0) };
    },
  };
}

// Combats Campagne gagnes par difficulte en ajoutant `ids` a l'ensemble B (deja fait avant).
const diffPlus = (m, B, ids) => { const avant = new Set([...B].filter(id => !ids.includes(id))), a = m.gain(avant).parDiff || [], b = m.gain(B).parDiff || [];
  return b.map(x => ({ d: x.d, plus: x.plus - (a.find(y => y.d === x.d)?.plus || 0) })).filter(x => x.plus > 0); };

// Contexte : ta sauvegarde (cartes possedees, niveaux) et la courbe d'XP du jeu.
export function contexte(G, S) {
  const need = k => { try { const x = G?.XP_NEED?.(k); if (Number.isFinite(x)) return x; } catch {} return Math.floor(30 * k ** 1.35); };
  const lv = id => S?.lv?.[id]?.l || 1;
  const C = {
    signature: collectionSignature(S),
    possede: id => !!S?.owned?.[id], lv, au99: id => lv(id) >= 99,
    // 5.62 : trio accepte par la limite de puissance de la V2 (tes Transcendances) ; un calcul d'avant la V2 peut en proposer d'autres.
    accepte: (() => { try { const L = G ? limitePuissance(G, S, { transcendance: null }) : null; return L ? L.ok : () => true; } catch { return () => true; } })(),
    nom: id => G?.CHAR_BY_ID?.[id]?.n || String(id), rarete: id => ({ M: 'LR', L: 'UR', E: 'SSR', R: 'SR', U: 'R', C: 'N' })[G?.CHAR_BY_ID?.[id]?.r] || '',
    xpNeuve: 0,
    xp99: id => { let x = 0; for (let k = lv(id); k < 99; k++) x += need(k); return Math.max(0, x - (S?.lv?.[id]?.xp || 0)); },
  };
  C.xpNeuve = C.xp99(-1); // carte neuve : niveau 1 vers 99
  return C;
}

// Plan complet. prive (facultatif, fourni par le script prive installe) : { modes: [...], bannieres: { serie: [{ id, arene }] }, guetter: [...] }.
// Un mode prive de meme cle remplace le mode public (ex. Tour exacte a la place de tour.json).
export function plan({ G, S, campagne, tour, raid, conseils, jeu, prive, engineVersion, strategicGoal, observations }) {
  const C = contexte(G, S), modes = {};
  const mc = modeCampagne(campagne, C); if (mc) modes.campagne = mc;
  const mt = tour?.collection === C.signature && tour?.niveaux === '99' ? modeTrios({ cle: 'tour', nom: 'Tour', unite: 'étages', niveaux: tour.niveaux, trios: (tour.classement?.length ? tour.classement : tour.trios || []).map(t => ({ ids: t.ids, v: t.etageMoyen })) }, C) : null; if (mt) modes.tour = mt;
  const mr = raid?.collection === C.signature && raid?.niveaux === '99' ? modeTrios({ cle: 'raid', nom: 'Raid', unite: '%', niveaux: raid.niveaux, trios: [...(raid.classement || []), ...(raid.premierTour || [])].map(t => ({ ids: t.ids, v: t.note })) }, C) : null; if (mr) modes.raid = mr;
  for (const m of (prive?.collection === C.signature ? prive.modes || [] : [])) { const x = m.gain ? m : modeTrios(m, C); if (x) modes[x.cle] = x; }
  const goal=goalOf(strategicGoal), modeKeys={campagne:'gainPve',arene:'gainPvp',tour:'gainTour',raid:'gainRaid'};
  const L = Object.values(modes).map(m=>goal==='balanced'?m:{...m,poids:modeWeight(goal,modeKeys[m.cle])}).filter(m=>m.poids>0), W = L.reduce((a, m) => a + m.poids, 0) || 1;
  const score = r1(L.reduce((a, m) => a + m.poids * m.pct, 0) / W);

  // Montees candidates : cartes qui manquent au 99 dans un trio utile, groupees comme elles servent.
  // Classement glouton : la meilleure montee (points / XP), puis les suivantes en supposant les precedentes faites
  // (une paire ne recompte pas le gain d'une carte deja proposee seule).
  const sets = new Map(); for (const m of L) for (const x of m.manques || []) if (x.length <= 3) sets.set(cle(x), x);
  const cands = [...sets.values()], B = new Set(), base = {};
  for (const m of L) base[m.cle] = { v: 0, pct: 0 };
  const cartes = [];
  while (cartes.length < 8) {
    let best = null;
    for (const ids0 of cands) {
      const ids = ids0.filter(id => !B.has(id)); if (!ids.length) continue;
      const M = new Set([...B, ...ids]), gains = {}; let pts = 0;
      for (const m of L) { const g = m.gain(M), d = g.v - base[m.cle].v; if (d > 0.05) { gains[m.cle] = { v: r1(d), unite: m.unite, trio: g.trio, parDiff: g.parDiff, source: m.source, _g: g }; pts += m.poids * (g.pct - base[m.cle].pct) / W; } }
      const xp = ids.reduce((a, id) => a + C.xp99(id), 0), parCent = xp ? pts / (xp / 1e5) : 0;
      if (pts >= 0.05 && (!best || parCent > best.parCent + 1e-9 || (Math.abs(parCent - best.parCent) <= 1e-9 && ids.length < best.ids.length))) best = { ids, xp, gains, points: pts, parCent };
    }
    if (!best) break;
    for (const id of best.ids) B.add(id);
    for (const [k, g] of Object.entries(best.gains)) { base[k] = { v: g._g.v, pct: g._g.pct }; delete g._g; }
    // Detail Campagne par difficulte : ce que cette montee ajoute en plus des precedentes.
    if (best.gains.campagne) best.gains.campagne.parDiff = diffPlus(modes.campagne, B, best.ids);
    cartes.push({ ids: best.ids, noms: best.ids.map(C.nom), raretes: best.ids.map(C.rarete), niveaux: best.ids.map(C.lv), xp: best.xp, gains: best.gains, points: r1(best.points), parCent: +best.parCent.toFixed(2) });
  }

  const raison = c => Object.entries(c.gains).map(([k, g]) => `${modes[k].nom.split(' ')[0]} +${String(g.v).replace('.', ',')} ${g.unite}`).join(', ');
  const n1 = cartes[0], idC = n1 ? n1.ids.slice().sort((a, b) => C.lv(a) - C.lv(b))[0] : null;
  const cible = n1 ? { id: idC, nom: C.nom(idC), niveau: C.lv(idC), xp: n1.xp, avec: n1.ids.filter(id => id !== idC).map(C.nom), raison: raison(n1) + ' au niveau 99' } : null;

  // Bannieres ouvertes (envoyees par le script) : valeur de leurs cartes pour tes modes.
  const now = Date.now(), tir = new Map((conseils?.collection === C.signature ? conseils.tirage || [] : []).map(b => [b.banniere, b]));
  const bannieres = (jeu?.bannieres || []).filter(b => !b.fin || b.fin > now).map(b => {
    const t = tir.get(b.serie), pv = prive?.bannieres?.[b.serie] || [], ids = new Set([...(t?.cartes || []).map(c => c.id), ...pv.map(c => c.id)]);
    const cs = [...ids].filter(Boolean).map(id => { const c = t?.cartes?.find(x => x.id === id), p = pv.find(x => x.id === id);
      return { id, nom: C.nom(id), rarete: C.rarete(id) || c?.rarete || '', possedee: C.possede(id), campagne: c?.gain ?? null, arene: p?.arene ?? null, tour: p?.tour ?? null }; });
    const utile = cs.filter(c => (c.campagne ?? 0) > 0.5 || (c.arene ?? 0) > 0.5 || (c.tour ?? 0) > 0.5);
    cs.sort((a, b) => Math.max(b.campagne ?? -99, b.arene ?? -99, b.tour ?? -99) - Math.max(a.campagne ?? -99, a.arene ?? -99, a.tour ?? -99));
    return { serie: b.serie, fin: b.fin || null, pity: b.pity || null, cartes: cs.slice(0, 6), calcule: !!t || pv.length > 0, verdict: !t && !pv.length ? 'inconnu' : utile.length ? 'tirer' : 'garder', utiles: utile.map(c => c.nom), xpDerriere: utile.filter(c => !c.possedee).length ? C.xpNeuve : 0 };
  });

  return {
    collection: C.signature,
    t: now, score, poids: Object.fromEntries(L.map(m => [m.cle, m.poids])),
    modes: L.map(({ gain, manques, ...m }) => m), cartes, cible, bannieres, guetter: prive?.guetter || [], strategicGoal:goal, observations:observations??null, invocation: planInvocation({ S, conseils, jeu, now, engineVersion, strategicGoal:goal }),
    manque: ['campagne', 'tour', 'raid'].filter(k => !modes[k]),
  };
}

// ---------- 5.70 : plan d'invocation (quelle banniere, avec quoi payer, dans quel ordre) ----------
// Mesure : conseils-ia.json partie « invocation » (bannieres normales et Souvenirs, avec tes cartes possedees).
// Etat du jeu : envoye par le script dans /jeu (invoc : tickets d'invocation, multis offertes, Ki, tickets LR, pity, bannieres ouvertes).
// Regles du jeu (pull) : la multi offerte et les tickets d'invocation marchent sur toute banniere, aux taux de la banniere ;
// au-dessus de 10 (20 en VIP) la reserve de tickets ne se recharge plus ; seul un x10 fait avancer la pity (+1), LR vedette au 50e.
export const BRUIT = 3, RESERVE_GEMMES = 150;
export function planInvocation({ S, conseils, jeu, now = Date.now(), engineVersion, strategicGoal }) {
  const inv = conseils?.invocation, iv = jeu?.invoc || null,goal=goalOf(strategicGoal);
  const palier = Number.isInteger(S?.rb?.n) ? S.rb.n : 0;
  const ki = iv?.ki ?? S?.ki ?? null, tickets = iv?.tickets ?? null, cap = iv?.cap ?? 10, multis = iv?.multis ?? 0, ticketsLR = iv?.ticketsLR ?? S?.ticketsLR ?? 0;
  if (!inv) return { mesure: false, etat: { ki, tickets, cap, multis, ticketsLR } };

  // Never advise spending from an old collection, old Transcendence tier, or a historical baseline.
  const aRefaire = (engineVersion != null && inv.version !== engineVersion) || (inv.nativePaired && ((inv.scope!=='active-banners'&&inv.inventoryKnown !== true) || inv.profile !== optimizationProfile(S))) || inv.palier !== palier || inv.collection !== collectionSignature(S) || inv.reference?.source !== 'kitsuv2-auto' || inv.searchRevision !== 3;
  const ouv = Array.isArray(iv?.ouvertes) ? iv.ouvertes : null;
  const ouverte = b => (b.souvenir || !b.fin || b.fin > now) && (!ouv || ouv.some(o => o.serie === b.serie && (!b.souvenir || o.souvenir)));
  const L = (aRefaire ? [] : inv.bannieres || []).filter(ouverte).map(b=>goalBanner(b,goal,goal==='balanced'&&!inv.nativePaired));
  if(inv.nativePaired||goal!=='balanced')L.sort((a,b)=>(b.objectiveGain??-Infinity)-(a.objectiveGain??-Infinity));
  const pity = b => +(iv?.pity?.[b.serie] ?? 0) || 0;
  const pityTarget=b=>{const x=ouv?.find(o=>o.serie===b.serie&&(!b.souvenir||o.souvenir))?.pityMax??b.pityMax;return Number.isSafeInteger(x)&&x>0?x:inv.nativePaired?null:50;};
  const fiables = L.filter(b => (b.parX10 > 0 || b.probabilitesVerifiees === false) && (b.objectiveGain ?? 0) > BRUIT && !['Peu rentable','Mesure incomplète'].includes(b.verdict));
  const choix = fiables[0] || L[0] || null, utile = !!choix && fiables.includes(choix);
  const etapes = [];
  if (choix && utile && multis > 0) etapes.push({ quoi: 'offerte', n: multis, txt: 'Multi-invocation ×10 offerte (' + multis + ')' });
  if (choix && utile && tickets != null && tickets >= 10) etapes.push({ quoi: 'tickets', fois: Math.floor(tickets / 10), txt: 'Tickets d\'invocation en ×10, ' + Math.floor(tickets / 10) + ' fois (' + tickets + ' à ' + (tickets % 10) + ')' });
  const manque = choix && pityTarget(choix)!=null ? Math.max(0, pityTarget(choix) - pity(choix) - etapes.reduce((a, e) => a + (e.quoi === 'offerte' ? e.n : e.quoi === 'tickets' ? e.fois : 0), 0)) : 50;
  const prix = manque * 50, tirer = !aRefaire && utile && inv.searchMode!=='quick' && pityTarget(choix)!=null && goal==='balanced' && choix.probabilitesVerifiees !== false && choix.verdict === 'Prioritaire' && choix.parX10 > 0.25 && ki != null && ki >= prix + RESERVE_GEMMES;
  const gemmes = aRefaire
    ? { verdict: 'garder', txt: 'Mesure périmée : relance le calcul avec ta collection actuelle avant de dépenser.' }
    : inv.scope==='active-banners'
      ? { verdict: 'garder', txt: 'Comparatif rapide des bannières ouvertes : ne dépense pas de gemmes sur ce seul aperçu.' }
    : tirer
      ? { verdict: 'tirer', fois: manque, prix, txt: 'Gemmes en ×10 jusqu\'à la pity : ' + manque + ' fois (' + prix + ' gemmes)' }
      : { verdict: 'garder', txt: choix?.probabilitesVerifiees === false ? 'Taux et pity non vérifiés : conserve tes gemmes. Classement par gain simulé uniquement.' : !choix ? 'Aucune bannière ouverte : garde tes gemmes' : !utile ? 'Aucune carte ou progression de doublon ne dépasse le bruit de mesure de ' + BRUIT + ' points : garde tes gemmes' : choix.verdict !== 'Prioritaire' ? 'Garde tes gemmes : la valeur attendue par ×10 ne justifie pas encore la dépense.' : 'Garde tes gemmes : il en faut ' + (prix + RESERVE_GEMMES) + ' pour aller jusqu\'à la pity' };
  const tl = inv.ticketLR || null;
  return {
    mesure: true, date: inv.date, version: inv.version || null, aRefaire, scope:inv.scope??null, elapsedMs:Number.isFinite(inv.elapsedMs)?inv.elapsedMs:null, inventoryKnown:inv.inventoryKnown??null, palier: inv.palier, plafond: inv.plafond, combats: inv.combats, partenaires: inv.partenaires ?? null, compositionsTestees: inv.compositionsTestees ?? null, simulationsReutilisees: inv.simulationsReutilisees ?? null, simulationsNouvelles: inv.simulationsNouvelles ?? null, modes: inv.modes ?? null, adaptStats: aRefaire ? null : inv.adaptStats ?? null, coverage: aRefaire ? null : inv.coverage ?? null, metaChanges: aRefaire ? null : inv.metaChanges ?? null, resumedCards: inv.resumedCards ?? 0, strategicGoal:goal, objectiveGain:choix?.objectiveGain??null, roadmap: strategicRoadmap(aRefaire?null:inv,aRefaire||conseils?.version!==inv.version?[]:conseils?.collectifsDeblocables||[],{ki,tickets,ticketsLR},goal), moduleComparisons:aRefaire?[]:inv.moduleComparisons||[], synergyComparisons:aRefaire?[]:inv.synergyComparisons||[], underrated:aRefaire?[]:[...underratedCards(inv.catalogue,'gainPve'),...underratedCards(inv.catalogue,'gainPvp')], observedTraining:inv.observedTraining??0, searchRevision:inv.searchRevision??null, searchMode:inv.searchMode??null, searchBudget:inv.searchBudget??null, catalogue: aRefaire ? null : inv.catalogue ?? null, raidScenario: inv.raidScenario ?? null, bruit: inv.bruit ?? BRUIT, reference: inv.reference,
    etat: { ki, tickets, cap, multis, ticketsLR },
    choix: choix && { serie: choix.serie, index: choix.index, souvenir: !!(choix.souvenir || choix.souvenirAussi), carte: choix.meilleure ? { id: choix.meilleure.id, nom: choix.meilleure.carte, rarete: choix.meilleure.rarete, gain: choix.meilleure.gain, gainPve: choix.meilleure.gainPve ?? null, gainPvp: choix.meilleure.gainPvp ?? null, gainTour: choix.meilleure.gainTour ?? null, gainRaid: choix.meilleure.gainRaid ?? null, gainEveilTour: choix.meilleure.gainEveilTour ?? null, gainEveilRaid: choix.meilleure.gainEveilRaid ?? null, gainEveilPvp: choix.meilleure.gainEveilPvp ?? null, pveRank: choix.meilleure.pveRank ?? null, pveLabel: choix.meilleure.pveLabel ?? null, pvpRank: choix.meilleure.pvpRank ?? null, pvpLabel: choix.meilleure.pvpLabel ?? null, possedee: !!choix.meilleure.possedee, duplicate: !!choix.meilleure.duplicate, currentStars: choix.meilleure.currentStars ?? null, nextStars: choix.meilleure.nextStars ?? null, copiesToSeven: choix.meilleure.copiesToSeven ?? null, evolution: choix.meilleure.evolution ?? null, eveilPossible: !!choix.meilleure.eveilPossible, gainDoublon: choix.meilleure.gainDoublon ?? null, gainEveil: choix.meilleure.gainEveil ?? null, chanceX10: choix.meilleure.chanceX10 } : null, garantie: choix.garantie, pity: pity(choix), pityMax:pityTarget(choix), objectiveGain:choix.objectiveGain??null, verdict: choix.verdict || null, probabilitesVerifiees: choix.probabilitesVerifiees ?? null, meilleurGain: choix.meilleurGain ?? null, utile },
    etapes, gemmes,
    ticketLR: tl && { n: ticketsLR, moyenne: tl.moyenne, lr: tl.lr, utiles: (tl.utiles || []).slice(0, 8), txt: ticketsLR > 0 ? 'Ticket LR : quand tu veux (LR au hasard sur ' + tl.lr + ', ' + (tl.utiles || []).length + ' utiles pour toi)' : null },
    bannieres: L.map(b => ({ rosterAvailable:b.rosterAvailable, serie: b.serie, souvenir: !!(b.souvenir || b.souvenirAussi), carte: b.meilleure?.carte || null, rarete: b.meilleure?.rarete || null, id: b.meilleure?.id || null, gain: b.meilleure?.gain ?? null, objectiveGain:b.objectiveGain??null, garantie: b.garantie, parX10: b.parX10, verdict: b.verdict || null, probabilitesVerifiees: b.probabilitesVerifiees ?? null, meilleurGain: b.meilleurGain ?? null, pity: pity(b), pityMax:pityTarget(b), cartes: (b.cartes || []).filter(c => inv.scope==='active-banners' || (c.gain ?? -Infinity) > BRUIT || c.duplicate && ((c.gain ?? -Infinity) > 0 || (c.gainEveil ?? -Infinity) > BRUIT) || ((c.pveRank != null && c.pveRank <= 5) || (c.pvpRank != null && c.pvpRank <= 5))).map(c => ({ id:c.id, carte:c.carte, rarete:c.rarete, gain:c.gain, objectiveGain:objectiveScore(c,goal), gainPve:c.gainPve ?? null, gainPvp:c.gainPvp ?? null, gainTour:c.gainTour ?? null, gainRaid:c.gainRaid ?? null, gainEveilTour:c.gainEveilTour ?? null, gainEveilRaid:c.gainEveilRaid ?? null, gainEveilPvp:c.gainEveilPvp ?? null, pveRank:c.pveRank ?? null, pveLabel:c.pveLabel ?? null, pvpRank:c.pvpRank ?? null, pvpLabel:c.pvpLabel ?? null, possedee:!!c.possedee, duplicate:!!c.duplicate, currentStars:c.currentStars ?? null, nextStars:c.nextStars ?? null, copiesToSeven:c.copiesToSeven ?? null, evolution:c.evolution ?? null, eveilPossible:!!c.eveilPossible, gainDoublon:c.gainDoublon ?? null, gainEveil:c.gainEveil ?? null })) })),
  };
}
