import { collectionSignature } from './plan.mjs';

export function cardBaseId(G, id) {
  try {
    const base = typeof G?.baseCardId === 'function' ? G.baseCardId(+id) : G?.CHAR_BY_ID?.[id]?.lrxBase;
    return base != null && Number.isFinite(+base) ? +base : +id;
  } catch {
    return +id;
  }
}

export function ownedBaseIds(G, S) {
  const ids = [
    ...Object.keys(S?.owned || {}).map(Number),
    ...(S?.eveil?.cartes || []).map(Number),
  ];
  return new Set(ids.map(id => cardBaseId(G, id)));
}

export function isOwnedCard(G, S, EV, id, owned = ownedBaseIds(G, S)) {
  return !!S?.owned?.[id] || owned.has(cardBaseId(G, id)) || !!EV?.eveillee?.(+id);
}

// Read the real native campaign report: etages.trios and etages.combats.
// A report from another collection, or a run at current levels, is not a valid baseline for level-99 pulls.
export function nativeCampaignTeams(report, S, G, EV) {
  const data = report?.etages;
  if (
    report?.collection !== collectionSignature(S) ||
    report?.niveaux !== '99' ||
    !Array.isArray(data?.trios) ||
    !Array.isArray(data?.combats)
  ) return [];

  const owned = ownedBaseIds(G, S), stats = new Map();
  const seuil = Number.isFinite(Number(data.seuil)) ? Number(data.seuil) : 60;
  const add = (trioIndex, score, fightId) => {
    const ids = data.trios[Number(trioIndex)];
    const p = Number(score);
    if (!Array.isArray(ids) || ids.length !== 3 || !Number.isFinite(p) || p < seuil || p > 100) return;
    const bases = ids.map(id => cardBaseId(G, id));
    if (new Set(bases).size !== 3 || !bases.every(id => owned.has(id))) return;
    const key = bases.slice().sort((a, b) => a - b).join(',');
    let item = stats.get(key);
    if (!item) {
      item = { ids: ids.map(Number), fights: new Map() };
      stats.set(key, item);
    }
    const fight = String(fightId ?? stats.size);
    item.fights.set(fight, Math.max(item.fights.get(fight) ?? -1, p));
  };

  for (const row of data.combats) {
    if (!Array.isArray(row)) continue;
    const fightId = row[0];
    // Best trio on this combat, all safe alternatives, and best trio already at level 99.
    add(row[2], row[3], fightId);
    add(row[4], row[5], fightId);
    for (const pair of Array.isArray(row[9]) ? row[9] : []) {
      if (Array.isArray(pair)) add(pair[0], pair[1], fightId);
    }
    if (Array.isArray(row[10])) add(row[10][0], row[10][1], fightId);
  }

  return [...stats.values()]
    .map(x => ({
      ids: x.ids,
      average: [...x.fights.values()].reduce((a, b) => a + b, 0) / Math.max(1, x.fights.size),
      coverage: x.fights.size,
    }))
    .sort((a, b) => b.average - a.average || b.coverage - a.coverage)
    .slice(0, 8)
    .map(x => x.ids);
}

// Classement global d'une carte : les variantes LR-X sont rattachees a leur carte de base.
export function globalCardRanks(teams, G) {
  const ranks = new Map();
  for (let i = 0; i < (teams || []).length; i++) {
    const ids = teams[i]?.ids || teams[i]?.t || teams[i] || [];
    for (const raw of ids) {
      const id = Number(raw?.id ?? raw);
      if (!Number.isFinite(id)) continue;
      const base = cardBaseId(G, id);
      if (!ranks.has(base)) ranks.set(base, i + 1);
    }
  }
  return ranks;
}

// Une copie fait progresser d'une etoile jusqu'a 7. A 7 etoiles, une LR non eveillee
// peut passer en LR-X ; cette projection reste distincte de l'obtention effective.
export function nextDuplicatePlan(stars, rarete, awakened = false) {
  const current = Math.max(0, Math.min(7, Number.isFinite(+stars) ? Math.floor(+stars) : 0));
  const next = Math.min(7, current + 1);
  return {
    currentStars: current,
    nextStars: next,
    starGain: next - current,
    copiesToSeven: Math.max(0, 7 - current),
    awakeningPathPossible: rarete === 'LR' && !awakened,
    awakeningPossible: rarete === 'LR' && !awakened && next >= 7,
    alreadyAwakened: !!awakened || rarete === 'LR-X',
  };
}
