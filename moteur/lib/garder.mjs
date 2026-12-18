// 5.69 : cartes a garder a la Transcendance (regles lues dans le moteur V2 le 28/11/2026) : gardees d'office (MR, LR-X,
// editions, exclusives de raid), puis 5 cartes au choix et 1 UR ou SSR en bonus ; tout le reste est supprime.
// Une carte seule ne sert a rien : on privilegie les trios surs de Campagne et les podiums natifs Tour, Raid et Arene
// compatibles avec le meme compte et le meme plafond. La presence dans les meilleurs trios globaux compte aussi, meme si
// les coequipiers ne sont pas encore possedes. Selection incrementale : couverture de combats, modes, puis puissance.
// Aucune simulation ici : un combat est garde s'il a un trio sur (>= seuil du calcul) dont les 3 cartes restent.

// Gardees d'office (lu dans le moteur W-nys6m9, G.rebirthKeeps) : editions, exclusives de raid ou de Souvenirs, LR de base des
// LR-X (lrxBase) et les cartes deja devenues LR-X (S.lrx). Toutes les MR sont des editions ou des exclusives.
export const estOffice = (G, S, c) => { if (!c) return false; if (typeof G?.rebirthKeeps === 'function') { try { return !!G.rebirthKeeps(S, c); } catch {} }
  return !!(c.edition || c.raidExclusive || c.memoryExclusive || (c.lrxBase && c.r === 'M')) || (Array.isArray(S?.lrx) && S.lrx.includes(c.id)); };
// LR simple qui peut devenir LR-X si on la garde (une seule au hasard parmi celles choisies).
export const peutLRX = c => !!c && c.r === 'M' && !c.appearanceRarity && !c.edition && !c.raidExclusive && !c.memoryExclusive && !c.prototype;

const BONUS = new Set(['UR', 'SSR', 'UR-X', 'SSR-X']); // place bonus : une UR ou SSR, versions X comprises (rebirthBonusX)

// Les cartes choisies tiennent-elles dans 5 places + 1 place UR/SSR ?
export const tient = (choix, classeDe, places = 5) => choix.length <= places || (choix.length === places + 1 && choix.some(id => BONUS.has(classeDe(id))));

// c3 : resultat cauchemar3 (avec etages) ; tw : resultat tour (ou null) ; owned : ids possedes ; office(id) : garde d'office ;
// classeDe(id) : 'LR', 'UR', 'SSR', 'MR', 'LR-X'... ; places : 5 (REBIRTH.KEEP).
export function cartesAGarder({ c3, provisional = false, tw = null, modes = [], owned, office, classeDe, places = 5, nom = String, lrx = () => false, force = () => 0, progress = () => ({}), base = id => id }) {
  const E = provisional ? {combats:[],trios:[],seuil:90} : c3?.etages;
  if ((!provisional&&!E?.combats?.length) || !Array.isArray(E?.trios)) return { err: 'calcul Campagne par combat absent' };
  const own = new Set(owned.map(Number)), off = new Set([...own].filter(office));
  const progression = id => {
    const raw = progress(id) || {};
    const stars = Math.max(0, Math.min(7, Math.trunc(Number(raw.stars) || 0)));
    const level = Math.max(1, Math.min(100, Math.trunc(Number(raw.level) || 1)));
    const modules = Math.max(0, Math.min(2, Math.trunc(Number(raw.modules) || 0)));
    const moduleLevels = Math.max(0, Number(raw.moduleLevels) || 0);
    const awakened = !!raw.awakened;
    // Seven-star LR investments receive a meaningful retention priority; large measured combat gains can still override it.
    const score = stars * 250000000 + level * 100000 + modules * 10000 + moduleLevels * 1000 + (awakened ? 100000 : 0);
    return { stars, level, modules, moduleLevels, awakened, score };
  };
  const priority = id => id==null?0:progression(id).score + (Number(force(id)) || 0);
  const T = E.trios, seuil = E.seuil ?? 60, noms = (E.resume || []).map(r => r.difficulte);
  // Presence in safe reference teams also values an owned card when its best global teammates are not owned yet.
  const metaPresence = new Map();
  for (const combat of E.combats) {
    const refs=[...new Set([...(combat[9]||[]).filter(x=>x[1]>=seuil).map(x=>x[0]),...(combat[3]>=seuil&&combat[2]>=0?[combat[2]]:[])])];
    for (const t of refs) if (Array.isArray(T[t])) for (const id of T[t]) if (own.has(+id)) metaPresence.set(+id,(metaPresence.get(+id)||0)+1);
  }
  const combats = E.combats.map(c => ({
    d: c[1],
    surs: [...new Set([...(c[9] || []).filter(x => x[1] >= seuil).map(x => x[0]), ...(c[3] >= seuil && c[2] >= 0 ? [c[2]] : [])])]
      .filter(t => t >= 0 && Array.isArray(T[t]) && T[t].every(id => own.has(+id))),
  }));
  const tTous = [...new Set(combats.flatMap(c => c.surs))];
  const allTours = (tw?.trios || []).filter(x => x.ids?.length === 3);
  const tours = allTours.filter(x => x.ids.every(id => own.has(+id))).sort((a, b) => (b.etageMoyen || 0) - (a.etageMoyen || 0));
  const modeTeams = modes.filter(x => ['tower', 'raid', 'arena'].includes(x.mode) && x.ids?.length === 3);
  const referenceTeams=new Map();
  for(const x of allTours)referenceTeams.set('tower|'+x.ids.map(Number).sort((a,b)=>a-b).join(','),x);
  for(const x of modeTeams)referenceTeams.set(x.mode+'|'+x.ids.map(Number).sort((a,b)=>a-b).join(','),x);
  for(const x of referenceTeams.values())for(const id of x.ids)if(own.has(+id))metaPresence.set(+id,(metaPresence.get(+id)||0)+1);
  const lrByBase = new Map();
  for (const id of own) {
    if (off.has(id) || classeDe(id) !== 'LR' || !lrx(id)) continue;
    const key = base(id), previous = lrByBase.get(key);
    if (previous == null || priority(id) > priority(previous) ||
      (priority(id) === priority(previous) && (metaPresence.get(id) || 0) > (metaPresence.get(previous) || 0))) lrByBase.set(key, id);
  }
  const lr = new Set(lrByBase.values());
  const bonusPool = [...own].filter(id => !off.has(id) && BONUS.has(classeDe(id)));
  const trioCombats = new Map();
  for (let i = 0; i < combats.length; i++) for (const t of combats[i].surs) {
    if (!trioCombats.has(t)) trioCombats.set(t, []);
    trioCombats.get(t).push(i);
  }
  const compatible = (ids, bonus) => ids.every(id => off.has(+id) || lr.has(+id) || (+id === bonus));
  const frequencies = new Map();
  for (const id of bonusPool) if (metaPresence.has(id)) frequencies.set(id,metaPresence.get(id));
  const bonusCandidates = bonusPool.sort((a, b) =>
    (frequencies.get(b) || 0) - (frequencies.get(a) || 0) ||
    priority(b) - priority(a) || a - b).slice(0, 8);
  if (!bonusCandidates.length) bonusCandidates.push(null);
  const markCoverage = (set, validTrio, byCard, added, covered) => {
    const candidates = new Set();
    if (added) for (const id of added) for (const t of byCard.get(id) || []) candidates.add(t);
    else for (const t of validTrio) candidates.add(t);
    for (const t of candidates) {
      if (!validTrio.has(t) || !T[t].every(id => set.has(+id))) continue;
      for (const i of trioCombats.get(t) || []) covered[i] = 1;
    }
  };
  const countCovered = covered => covered.reduce((n, x) => n + x, 0);
  const modeScore = (set, validModes) => validModes.filter(x => x.ids.every(id => set.has(+id))).length;
  const towerFloor = (set, validTours) => validTours.find(x => x.ids.every(id => set.has(+id)))?.etageMoyen ?? 0;
  const build = bonus => {
    const validTrio = new Set(tTous.filter(t => compatible(T[t], bonus)));
    const validTours = allTours.filter(x => compatible(x.ids, bonus));
    const validModes = modeTeams.filter(x => compatible(x.ids, bonus));
    const byCard = new Map();
    for (const t of validTrio) for (const id of T[t]) {
      if (!byCard.has(+id)) byCard.set(+id, []);
      byCard.get(+id).push(t);
    }
    const candidateTeams = new Map();
    for (const t of validTrio) candidateTeams.set(T[t].map(Number).slice().sort((a,b)=>a-b).join(','), T[t].map(Number));
    for (const x of [...validTours, ...validModes]) candidateTeams.set(x.ids.map(Number).slice().sort((a,b)=>a-b).join(','), x.ids.map(Number));
    const selected = [], makeSet = list => new Set([...off, ...list, ...(bonus == null ? [] : [bonus])]);
    let set = makeSet(selected), covered = new Uint8Array(combats.length);
    markCoverage(set, validTrio, byCard, null, covered);
    let current = countCovered(covered), modesKept = modeScore(set, validModes), floor = towerFloor(set, validTours);
    const evaluateAdd = missing => {
      const next = new Set(set); for (const id of missing) next.add(id);
      const candidates = new Set();
      for (const id of missing) for (const t of byCard.get(id) || []) candidates.add(t);
      const newFights = new Set();
      for (const t of candidates) {
        if (!validTrio.has(t) || !T[t].every(id => next.has(+id)) || T[t].every(id => set.has(+id))) continue;
        for (const i of trioCombats.get(t) || []) if (!covered[i]) newFights.add(i);
      }
      const nextModes = modeScore(next, validModes), nextFloor = towerFloor(next, validTours);
      const gain = newFights.size, modeGain = nextModes - modesKept, floorGain = nextFloor - floor;
      const strength = missing.reduce((n, id) => n + priority(id) + (metaPresence.get(id) || 0) * 1000, 0);
      return { next, gain, nextModes, nextFloor, score: gain / missing.length + modeGain * 0.15 + floorGain / 100000 + strength / 1e9 };
    };
    while (selected.length < places) {
      let best = null;
      for (const ids of candidateTeams.values()) {
        const missing = ids.filter(id => !set.has(+id));
        if (!missing.length || missing.length > places - selected.length || missing.some(id => !lr.has(+id))) continue;
        const trial = evaluateAdd(missing);
        if (!(trial.gain > 0 || trial.nextModes > modesKept || trial.nextFloor > floor)) continue;
        if (!best || trial.score > best.score) best = { ...trial, missing };
      }
      if (!best) {
        for (const id of lr) {
          if (selected.includes(id)) continue;
          const trial = evaluateAdd([id]);
          const score = trial.score;
          if (!best || score > best.score) best = { ...trial, missing: [id], score };
        }
      }
      if (!best) break;
      selected.push(...best.missing);
      set = best.next;
      markCoverage(set, validTrio, byCard, best.missing, covered);
      current = countCovered(covered); modesKept = best.nextModes; floor = best.nextFloor;
    }
    return { bonus, selected, validTrio, validTours, validModes, set, covered, gardes: current, etage: floor, modes: modesKept };
  };
  const results = bonusCandidates.map(build).sort((a, b) =>
    b.gardes - a.gardes || b.etage - a.etage || b.modes - a.modes ||
    priority(b.bonus) - priority(a.bonus));
  const best = results[0], final = best.set;
  const garde = (set, validTrio = best.validTrio) => {
    const covered = new Uint8Array(combats.length);
    markCoverage(set, validTrio, new Map(), null, covered);
    return covered;
  };
  const compte = set => countCovered(garde(set));
  const allCovered = garde(own, new Set(tTous));
  const tous = countCovered(allCovered), gardes = best.gardes, parDiff = {};
  for (let i = 0; i < combats.length; i++) {
    const d = combats[i].d;
    parDiff[d] ||= { combats: 0, gardes: 0, avecTout: 0 };
    parDiff[d].combats++;
    if (best.covered[i]) parDiff[d].gardes++;
    if (allCovered[i]) parDiff[d].avecTout++;
  }
  const cards = best.selected.map(id => {
    const sans = new Set(final); sans.delete(id);
    const perte = gardes - compte(sans);
    const tour = best.validTours.some(x => x.ids.map(Number).includes(id) && x.ids.every(y => final.has(+y))) || best.validModes.some(x => x.mode === 'tower' && x.ids.includes(id) && x.ids.every(y => final.has(+y)));
    const raid = best.validModes.some(x => x.mode === 'raid' && x.ids.includes(id) && x.ids.every(y => final.has(+y)));
    const arena = best.validModes.some(x => x.mode === 'arena' && x.ids.includes(id) && x.ids.every(y => final.has(+y)));
    const p = progression(id);
    const raison = p.stars >= 7 ? '7★ · investissement prioritaire' : p.stars > 0 ? `${p.stars}★ · progression conservée` : p.modules > 0 ? `${p.modules} module(s) équipé(s)` : `Niveau ${p.level} · meilleure valeur disponible`;
    return { id, nom: nom(id), classe: classeDe(id), combats: perte, globalPresence:metaPresence.get(id)||0, stars:p.stars, level:p.level, awakened:p.awakened, modules:p.modules, moduleLevels:p.moduleLevels, raison, campagne: perte > 0, tour, raid, arena, devientLRX: true, bonus: false };
  }).sort((a, b) => b.combats - a.combats || priority(b.id) - priority(a.id));
  if (best.bonus != null) {
    const sans = new Set(final); sans.delete(best.bonus);
    const perte = gardes - compte(sans);
    const tour = best.validTours.some(x => x.ids.map(Number).includes(best.bonus) && x.ids.every(y => final.has(+y))) || best.validModes.some(x => x.mode === 'tower' && x.ids.includes(best.bonus) && x.ids.every(y => final.has(+y)));
    const raid = best.validModes.some(x => x.mode === 'raid' && x.ids.includes(best.bonus) && x.ids.every(y => final.has(+y)));
    const arena = best.validModes.some(x => x.mode === 'arena' && x.ids.includes(best.bonus) && x.ids.every(y => final.has(+y)));
    const p = progression(best.bonus);
    cards.push({ id: best.bonus, nom: nom(best.bonus), classe: classeDe(best.bonus), combats: perte, globalPresence:metaPresence.get(best.bonus)||0, stars:p.stars, level:p.level, awakened:p.awakened, modules:p.modules, moduleLevels:p.moduleLevels, raison:`Bonus UR/SSR · ${p.stars}★`, campagne: perte > 0, tour, raid, arena, devientLRX: false, bonus: true });
  }
  return {
    seuil, places, provisional, office: [...off].map(id => ({ id, nom: nom(id), classe: classeDe(id) })),
    modesAnalyses:[...new Set(modeTeams.map(x=>x.mode))], cartes: cards, bonus: best.bonus, libres: Math.max(0, places - best.selected.length),
    avertissement: best.selected.length < places ? 'Moins de cinq LR éligibles disponibles.' : null,
    campagne: { combats: combats.length, gardes, avecTout: tous, parDiff, difficultes: noms },
    tour: { avecTout: tours[0]?.etageMoyen ?? null, apres: best.etage || null },
  };
}
