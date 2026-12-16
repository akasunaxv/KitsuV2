// 5.69 : cartes a garder a la Transcendance (regles lues dans le moteur V2 le 28/11/2026) : gardees d'office (MR, LR-X,
// editions, exclusives de raid), puis 5 cartes au choix et 1 UR ou SSR en bonus ; tout le reste est supprime.
// Une carte seule ne sert a rien : on garde des trios entiers. Source : le calcul Campagne du palier suivant (plafond de
// puissance de ce palier), colonne `autres` de etages (jusqu'a 7 trios surs a 3 etoiles par combat), et le calcul Tour du
// meme palier (trios classes par etage moyen). Choix glouton par trio : a chaque pas, le trio sur dont les cartes manquantes
// couvrent le plus de combats nouveaux par carte ajoutee, tant que les cartes tiennent dans 5 + 1 (UR ou SSR).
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
export function cartesAGarder({ c3, tw = null, modes = [], owned, office, classeDe, places = 5, nom = String, lrx = () => false, force = () => 0, base = id => id }) {
  const E = c3?.etages;
  if (!E?.combats?.length || !E.trios) return { err: 'calcul Campagne par combat absent' };
  const own = new Set(owned.map(Number)), off = new Set([...own].filter(office));
  const T = E.trios, seuil = E.seuil ?? 60, noms = (E.resume || []).map(r => r.difficulte);
  const lrByBase=new Map();
  for(const id of own){
    if(off.has(id)||classeDe(id)!=='LR'||!lrx(id))continue;
    const key=base(id),previous=lrByBase.get(key);
    if(previous==null||(Number(force(id))||0)>(Number(force(previous))||0))lrByBase.set(key,id);
  }
  const lr = new Set(lrByBase.values());
  if (!lr.size) return { err: 'aucune LR pouvant devenir LR-X dans ta collection', office: [...off] };
  const bonusPool = [...own].filter(id => !off.has(id) && BONUS.has(classeDe(id)));
  const combats = E.combats.map(c => ({
    d: c[1],
    surs: [...new Set([...(c[9] || []).filter(x => x[1] >= seuil).map(x => x[0]), ...(c[3] >= seuil && c[2] >= 0 ? [c[2]] : [])])]
      .filter(t => t >= 0 && Array.isArray(T[t]) && T[t].every(id => own.has(+id))),
  }));
  const tTous = [...new Set(combats.flatMap(c => c.surs))];
  const tours = (tw?.trios || []).filter(x => x.ids?.length === 3 && x.ids.every(id => own.has(+id)))
    .sort((a, b) => (b.etageMoyen || 0) - (a.etageMoyen || 0));
  const modeTeams=modes.filter(x=>['tower','raid','arena'].includes(x.mode)&&x.ids?.length===3&&x.ids.every(id=>own.has(+id)));
  const compatible = (ids, bonus) => ids.every(id => off.has(+id) || lr.has(+id) || (+id === bonus));
  const frequencies = new Map();
  for (const t of tTous) {
    const outside = T[t].filter(id => !off.has(+id) && !lr.has(+id));
    if (outside.length === 1 && BONUS.has(classeDe(outside[0]))) frequencies.set(outside[0], (frequencies.get(outside[0]) || 0) + 1);
  }
  for (const x of [...tours,...modeTeams]) {
    const outside = x.ids.filter(id => !off.has(+id) && !lr.has(+id));
    if (outside.length === 1 && BONUS.has(classeDe(outside[0]))) frequencies.set(outside[0], (frequencies.get(outside[0]) || 0) + 1);
  }
  const bonusCandidates = bonusPool.sort((a, b) =>
    (frequencies.get(b) || 0) - (frequencies.get(a) || 0) ||
    (Number(force(b)) || 0) - (Number(force(a)) || 0) || a - b).slice(0, 24);
  if (!bonusCandidates.length) bonusCandidates.push(null);
  const cover = (set, validTrio) => combats.filter(c => c.surs.some(t =>
    validTrio.has(t) && T[t].every(id => set.has(+id)))).length;
  const towerFloor = (set, validTours) => validTours.find(x => x.ids.every(id => set.has(+id)))?.etageMoyen ?? null;
  const modeScore = (set, validModes) => validModes.filter(x=>x.ids.every(id=>set.has(+id))).length;
  const build = bonus => {
    const validTrio = new Set(tTous.filter(t => compatible(T[t], bonus)));
    const validTours = tours.filter(x => compatible(x.ids, bonus));
    const validModes = modeTeams.filter(x=>compatible(x.ids,bonus));
    const selected = [];
    const makeSet = list => new Set([...off, ...list, ...(bonus == null ? [] : [bonus])]);
    let current = cover(makeSet(selected), validTrio), floor = towerFloor(makeSet(selected), validTours) || 0, modesKept=modeScore(makeSet(selected),validModes);
    while (selected.length < places) {
      let best = null;
      for (const t of validTrio) {
        const missing = T[t].map(Number).filter(id => !off.has(id) && id !== bonus && !selected.includes(id));
        if (!missing.length || missing.length > places - selected.length || missing.some(id => !lr.has(id))) continue;
        const next = [...selected, ...missing], set = makeSet(next);
        const count = cover(set, validTrio), stage = towerFloor(set, validTours) || 0;
        const gain = count - current, modesNext=modeScore(set,validModes), score = gain / missing.length + (stage - floor) / 100000 + (modesNext-modesKept)/100;
        if ((gain > 0 || stage > floor || modesNext>modesKept) && (!best || score > best.score))
          best = { next, count, stage, modesNext, score };
      }
      if (best) {
        selected.splice(0, selected.length, ...best.next);
        current = best.count; floor = best.stage; modesKept=best.modesNext;
        continue;
      }
      // Fill any remaining LR places with the strongest remaining eligible cards.
      let pick = null;
      for (const id of lr) {
        if (selected.includes(id)) continue;
        const next = [...selected, id], set = makeSet(next);
        const count = cover(set, validTrio), stage = towerFloor(set, validTours) || 0;
        const modesNext=modeScore(set,validModes),score = (count - current) * 1e6 + (stage - floor) * 10 + (modesNext-modesKept)*100 + (Number(force(id)) || 0) / 1e6;
        if (!pick || score > pick.score) pick = { id, count, stage, modesNext, score };
      }
      if (!pick) break;
      selected.push(pick.id); current = pick.count; floor = pick.stage; modesKept=pick.modesNext;
    }
    // Improve the five-card set with one-for-one swaps, preserving the LR-only rule.
    for (let pass = 0; pass < 2; pass++) {
      let improved = false;
      for (let i = 0; i < selected.length; i++) {
        let best = null;
        for (const id of lr) {
          if (selected.includes(id)) continue;
          const next = selected.map((x, j) => j === i ? id : x), set = makeSet(next);
          const count = cover(set, validTrio), stage = towerFloor(set, validTours) || 0;
          const modesNext=modeScore(set,validModes);
          if (count > current || (count === current && (stage > floor || modesNext>modesKept))) {
            if (!best || count > best.count || (count === best.count && (stage > best.stage || (stage===best.stage&&modesNext>best.modesNext))))
              best = { next, count, stage, modesNext };
          }
        }
        if (best) {
          selected.splice(0, selected.length, ...best.next);
          current = best.count; floor = best.stage; modesKept=best.modesNext; improved = true;
        }
      }
      if (!improved) break;
    }
    return { bonus, selected, validTrio, validTours, validModes, set: makeSet(selected), gardes: cover(makeSet(selected), validTrio), etage: towerFloor(makeSet(selected), validTours) || 0, modes:modeScore(makeSet(selected),validModes) };
  };
  const results = bonusCandidates.map(build).sort((a, b) =>
    b.gardes - a.gardes || b.etage - a.etage || b.modes-a.modes ||
    (Number(force(b.bonus)) || 0) - (Number(force(a.bonus)) || 0));
  const best = results[0], final = best.set;
  const garde = set => combats.map(c => c.surs.some(t => T[t].every(id => set.has(+id))));
  const compte = set => garde(set).filter(Boolean).length;
  const tous = compte(own), gardes = compte(final), parDiff = {};
  garde(final).forEach((ok, i) => {
    const d = combats[i].d;
    parDiff[d] ||= { combats: 0, gardes: 0, avecTout: 0 };
    parDiff[d].combats++; if (ok) parDiff[d].gardes++;
  });
  garde(own).forEach((ok, i) => { if (ok) parDiff[combats[i].d].avecTout++; });
  const cards = best.selected.map(id => {
    const sans = new Set(final); sans.delete(id);
    const perte = gardes - compte(sans);
    const tour = best.validTours.some(x => x.ids.map(Number).includes(id) && x.ids.every(y => final.has(+y))) || best.validModes.some(x=>x.mode==='tower'&&x.ids.includes(id)&&x.ids.every(y=>final.has(+y)));
    const raid=best.validModes.some(x=>x.mode==='raid'&&x.ids.includes(id)&&x.ids.every(y=>final.has(+y)));
    const arena=best.validModes.some(x=>x.mode==='arena'&&x.ids.includes(id)&&x.ids.every(y=>final.has(+y)));
    return { id, nom: nom(id), classe: classeDe(id), combats: perte, campagne: perte > 0, tour, raid, arena, devientLRX: true, bonus: false };
  }).sort((a, b) => b.combats - a.combats || (Number(force(b.id)) || 0) - (Number(force(a.id)) || 0));
  if (best.bonus != null) {
    const sans = new Set(final); sans.delete(best.bonus);
    const perte = gardes - compte(sans);
    const tour = best.validTours.some(x => x.ids.map(Number).includes(best.bonus) && x.ids.every(y => final.has(+y))) || best.validModes.some(x=>x.mode==='tower'&&x.ids.includes(best.bonus)&&x.ids.every(y=>final.has(+y)));
    const raid=best.validModes.some(x=>x.mode==='raid'&&x.ids.includes(best.bonus)&&x.ids.every(y=>final.has(+y)));
    const arena=best.validModes.some(x=>x.mode==='arena'&&x.ids.includes(best.bonus)&&x.ids.every(y=>final.has(+y)));
    cards.push({ id: best.bonus, nom: nom(best.bonus), classe: classeDe(best.bonus), combats: perte, campagne: perte > 0, tour, raid, arena, devientLRX: false, bonus: true });
  }
  return {
    seuil, places, office: [...off].map(id => ({ id, nom: nom(id), classe: classeDe(id) })),
    cartes: cards, bonus: best.bonus, libres: Math.max(0, places - best.selected.length),
    avertissement: best.selected.length < places ? 'Moins de cinq LR éligibles disponibles.' : null,
    campagne: { combats: combats.length, gardes, avecTout: tous, parDiff, difficultes: noms },
    tour: { avecTout: tours[0]?.etageMoyen ?? null, apres: best.etage || null },
  };
}
