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
    owner: Math.floor(i / 3),
  }));
  let state = G.createRaidCombat(roster, seed, 0, G.raidConfig(raid, 3));
  for (let turn = 0; turn < 80 && !state.outcome; turn++) {
    const orders = [];
    for (let seat = 0; seat < 3; seat++) {
      const allies = state.battle.units.filter(
        (unit) => unit.alive && unit.owner === seat,
      );
      const actions = allies.map((unit, index) => ({
        unit: unit.key,
        kind:
          index === 0 &&
          state.forecast?.breaks &&
          state.turn >= state.ruptureAt[seat]
            ? "rupture"
            : "basic",
      }));
      orders.push(...G.validateRaidActions(state, seat, actions));
    }
    state = G.resolveRaidTurn(state, orders, 0);
    if (!state.outcome) G.prepareRaidTurn(state, 0);
  }
  return state.outcome === "WON";
}
