// Adapt only the local simulation inputs. The game and the save remain untouched.
export function equippedEngine(G, save, request, cap) {
  if (!request || request.kind === "off") return G;
  const stock = G.gearState(structuredClone(save));
  const map = new Map();
  if (request.kind === "equipped") {
    const byId = new Map(stock.items.map((x) => [String(x.uid), x]));
    for (const [id, uids] of Object.entries(stock.eq || {}))
      if (Array.isArray(uids))
        map.set(+id, uids.map((uid) => byId.get(String(uid))).filter(Boolean));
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
  const choices=request.kind==='stock'?stock.items:request.kind==='farm'?
    G.GEAR.filter(m=>m.on).flatMap(m=>[3,2,1].map(r=>({id:m.id,r,lv:G.gearLvMax(r)}))):[];
  if (!map.size&&!choices.length) return G;
  const cache = new Map();
  function dress(team, raid = false) {
    const mine = raid ? team.filter((c) => c.owner === 0) : team;
    if(mine.every(c=>Array.isArray(c.g)))return team;
    if (!choices.length&&!mine.some((c) => map.get(+c.id)?.length)) return team;
    const key = mine.map((c) => c.id + ":" + Number(!!c.awakened)).join(",");
    let selected = cache.get(key);
    if (!selected) {
      selected = new Map();
      const items = [],
        eq = {},
        ids = mine.map((c) => +c.id);
      if(choices.length){
        // A reproducible legal starting loadout for every trio, independent of job order.
        const used=new Set();
        for(const [k,c] of mine.entries()){
          const slots=G.gearSlots(!!c.awakened);
          const valid=[];
          for(let offset=0;offset<choices.length&&valid.length<slots;offset++){
            const item=choices[(k+offset+ids.reduce((sum,id)=>sum+id,0))%choices.length];
            if(item.uid!=null&&used.has(String(item.uid)))continue;
            const candidate={...item,uid:items.length+1},next=items.concat(candidate);
            const test={...eq,[c.id]:[...(eq[c.id]||[])]};
            if(G.gearPlace(next,test,c.id,valid.length,candidate.uid,slots)||
              G.gearTeamClash({items:next,eq:test},ids)||G.teamPowerSum(ids)+G.gearPower({items:next,eq:test},ids)>cap)continue;
            Object.assign(eq,test);items.push(candidate);valid.push(item);if(item.uid!=null)used.add(String(item.uid));
          }
          if(valid.length)selected.set(+c.id,valid);
        }
      } else {
        const used = new Set();
        for (const c of mine) {
          const slots = G.gearSlots(!!c.awakened);
          const valid = [];
          for (const m of map.get(+c.id) || []) {
            if (valid.length >= slots) break;
            const source = m.uid == null ? null : String(m.uid);
            if (source !== null && used.has(source)) continue;
            const uid = items.length + 1;
            const candidate = { id: m.id, r: m.r, lv: m.lv, uid };
            const next = items.concat(candidate), test = { ...eq, [c.id]: [...(eq[c.id] || [])] };
            if (G.gearPlace(next, test, +c.id, valid.length, uid, slots) ||
                G.gearTeamClash({items:next,eq:test},ids) ||
                G.teamPowerSum(ids)+G.gearPower({items:next,eq:test},ids)>cap) continue;
            Object.assign(eq,test);items.push(candidate);
            valid.push(source === null ? candidate : { ...candidate, uid:m.uid });
            if (source !== null) used.add(source);
          }
          if (valid.length) selected.set(+c.id, valid);
        }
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
    v2Equipment: JSON.stringify(['6.9.5',cap, [...map],request.kind,choices]),
    setupBattle: (f, t, ...args) => G.setupBattle(f, dress(t), ...args),
    setupTower: (f, t, ...args) => G.setupTower(f, dress(t), ...args),
    createRaidCombat: (t, ...args) =>
      G.createRaidCombat(dress(t, true), ...args),
  };
}
