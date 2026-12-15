import { jouer } from "./raid-strategy.mjs";
export function playRaid(G, team, raid, seed) {
  const excluded = new Set(team.map((card) => G.baseCardId(card.id)));
  const partners = [];
  for (const card of Object.values(G.CHAR_BY_ID)) {
    const base = G.baseCardId(card.id);
    if (
      card.r !== "M" ||
      card.special ||
      card.raidExclusive ||
      excluded.has(base)
    )
      continue;
    excluded.add(base);
    partners.push({ id: card.id, lv: 99, stars: 0 });
    if (partners.length === 6) break;
  }
  if (partners.length !== 6)
    throw Error("Pas assez de cartes pour le scénario coopératif.");
  const roster = [...team, ...partners].map((card, i) => ({
    id: card.id,
    lv: card.lv,
    stars: card.stars,
    awakened: card.awakened,
    g: card.g || [],
    owner: Math.floor(i / 3),
  }));
  return jouer(G, roster, seed, { raid }).gagne;
}
