// Adapt only the local simulation inputs. The game and the save remain untouched.
export function equippedEngine(G, save, request, cap) {
  if (!request || request.kind === "off") return G;
  const stock = G.gearState(structuredClone(save));
  const map = new Map();
  if (request.kind === "equipped") {
    const byId = new Map(stock.items.map((x) => [x.uid, x]));
    for (const [id, uids] of Object.entries(stock.eq || {}))
      if (Array.isArray(uids))
        map.set(+id, uids.map((uid) => byId.get(+uid)).filter(Boolean));
  } else if (request.kind === "podium") {
    for (const c of (request.cards || []).slice(0, 3)) {
      if (!save.owned?.[c.id]) continue;
      map.set(
        +c.id,
        (c.g || [])
          .slice(0, 2)
          .filter(
            (x) =>
              G.GEAR.some((i) => i.on && i.id === x.id) &&
              [1, 2, 3].includes(x.r) &&
              Number.isInteger(x.lv) &&
              x.lv >= 0 &&
              x.lv <= G.gearLvMax(x.r),
          ),
      );
    }
  }
  if (!map.size) return G;
  const cache = new Map();
  function dress(team, raid = false) {
    const mine = raid ? team.filter((c) => c.owner === 0) : team;
    if (!mine.some((c) => map.get(+c.id)?.length)) return team;
    const key = mine.map((c) => c.id + ":" + Number(!!c.awakened)).join(",");
    let selected = cache.get(key);
    if (!selected) {
      selected = new Map();
      const items = [],
        eq = {},
        ids = mine.map((c) => +c.id);
      for (const c of mine) {
        const slots = G.gearSlots(!!c.awakened);
        const valid = [];
        for (const m of (map.get(+c.id) || []).slice(0, slots)) {
          const uid = items.length + 1;
          items.push({ id: m.id, r: m.r, lv: m.lv, uid });
          if (G.gearPlace(items, eq, +c.id, valid.length, uid, slots)) continue;
          valid.push(items.at(-1));
        }
        if (valid.length) selected.set(+c.id, valid);
      }
      if (
        G.gearTeamClash({ items, eq }, ids) ||
        G.teamPowerSum(ids) + G.gearPower({ items, eq }, ids) > cap
      )
        selected.clear();
      if (cache.size > 12000) cache.clear();
      cache.set(key, selected);
    }
    return team.map((c) =>
      (!raid || c.owner === 0) && selected.has(+c.id)
        ? { ...c, g: selected.get(+c.id) }
        : c,
    );
  }
  return {
    ...G,
    v2Dress: dress,
    v2Equipment: JSON.stringify([cap, [...map]]),
    setupBattle: (f, t, ...args) => G.setupBattle(f, dress(t), ...args),
    setupTower: (f, t, ...args) => G.setupTower(f, dress(t), ...args),
    createRaidCombat: (t, ...args) =>
      G.createRaidCombat(dress(t, true), ...args),
  };
}
