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

// Only use native campaign teams when the report belongs to this exact collection snapshot.
export function nativeCampaignTeams(report, S, G, EV) {
  const data = report?.modulesV2;
  if (!data || data.fingerprint !== collectionSignature(S) || !Array.isArray(data.worlds)) return [];
  const owned = ownedBaseIds(G, S), seen = new Set(), teams = [];
  const score = w => w.total > 0 ? w.safe / w.total : w.attempts > 0 ? w.points / w.attempts : 0;
  for (const world of [...data.worlds].sort((a, b) => score(b) - score(a) || (b.points || 0) - (a.points || 0))) {
    const ids = (world.cards || []).map(c => +c.id);
    const bases = ids.map(id => cardBaseId(G, id));
    if (ids.length !== 3 || new Set(bases).size !== 3 || !bases.every(id => owned.has(id))) continue;
    const key = bases.slice().sort((a, b) => a - b).join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    teams.push(ids);
  }
  return teams;
}
