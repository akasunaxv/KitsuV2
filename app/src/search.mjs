import {train,move} from './tactics.mjs';
import {observed} from './roster.mjs';
import {trainDuel} from './learner.mjs';
import {adviseGlobal} from './advisor.mjs';
import {recommend} from './opening.mjs';
import { climb } from "./tower.mjs";
import { playRaid } from "./raid.mjs";
export function inspect(G, s) {
  if (!s?.owned || Array.isArray(s.owned) || typeof s.owned !== "object")
    throw Error(
      "Export sans collection. Utilise le bouton Enregistrer du guide.",
    );
  const cards = [];
  for (const key of Object.keys(s.owned)) {
    const id = Number(key),
      x = G.CHAR_BY_ID[id];
    if (!x || !(s.owned[key] > 0)) continue;
    const rarity = G.cardRarityForOwner(x, s).name;
    if (!["MR", "LR-X", "LR"].includes(rarity)) continue;
    const awakened = G.cardIsAwakened(s, id) || !!s.eveil?.cartes?.includes(id);
    cards.push({
      id,
      name: x.n,
      img: x.img,
      rarity,
      base: G.baseCardId(id),
      awakened,
      aw: s.eveil?.aw ?? G.withAwOf?.(s,[{id}])?.[0]?.aw ?? 0,
      slots: G.gearSlots(awakened),
      stars: s.stars?.[id] || 0,
      lv: awakened ? 100 : 99,
      level: s.lv?.[id]?.l || 1,
      power: G.cardPower(id),
    });
  }
  const catalog = G.GEAR.filter((m) => m.on).flatMap((m) =>
    [1, 2, 3].map((r) => {
      let shards = 0,
        frags = 0,
        lv = 0;
      for (; lv < G.gearLvMax(r); lv++) {
        shards += G.gearUpCost({ r, lv });
        frags += G.gearUpFrags({ r, lv });
      }
      return {
        id: m.id,
        name: m.name,
        r,
        lv,
        shards,
        frags,
        desc: m.desc[r - 1],
        passive: m.pdesc?.[r - 1],
        grade: G.GEAR_RAR_NAME[r],
      };
    }),
  );
  const inventory = Array.isArray(s.gear?.items)
    ? G.gearState(structuredClone(s)).items
    : null;
  return {
    cards,
    opponents:Object.values(G.CHAR_BY_ID).filter(c=>c.r==='M'&&!c.prototype).map(c=>({id:c.id,name:c.n})),
    costs:G.GEAR_RULES.CRAFT,
    catalog,
    inventory,
    cap: G.powerCap(s),
    rb: s.rb?.n ?? 0,
    worlds: G.WORLDS.map((w) => ({
      id: w.id,
      name: w.name,
      count: G.openFights(w, Date.now()).length,
    })),
    raids: G.RAIDS.map((r) => ({ name: r.name, id: r.id })),
  };
}
export function* combinations(cards) {
  for (let i = 0; i < cards.length; i++)
    for (let j = i + 1; j < cards.length; j++)
      for (let k = j + 1; k < cards.length; k++)
        yield [cards[i], cards[j], cards[k]];
}
export function valid(G, t, cap, pvp = false) {
  const ids = t.map((x) => x.id);
  if (
    new Set(t.map((x) => x.base)).size !== 3 ||
    (pvp && G.pvpRoleOver(ids)) ||
    G.teamPowerSum(ids) > cap
  )
    return false;
  const items = [],
    eq = {}, used = new Set();
  for (const x of t)
    for (const [i, m] of (x.g || []).entries()) {
      const physical=m.stockId??m.uid;
      if(physical!=null){const key=String(physical);if(used.has(key))return false;used.add(key)}
      const uid = items.length + 1;
      items.push({ ...m, uid });
      if (G.gearPlace(items, eq, x.id, i, uid, x.slots)) return false;
    }
  return (
    !G.gearTeamClash({ items, eq }, ids) &&
    G.teamPowerSum(ids) + G.gearPower({ items, eq }, ids) <= cap
  );
}
export function auto(G, st, pvp = false, choose = null, tactic = null) {
  const B = G.BC;
  let lost = false;
  const check = (events) => {
    if (events?.some((e) => e.t === "ko" && e.dst?.side === "ally"))
      lost = true;
  };
  for (let i = 0; i < 2000 && !B.outcome(st); i++) {
    const u = B.nextActor(st),
      turn = B.startTurn(st, u);
    check(turn.ev);
    if (!u.alive || turn.skip || B.outcome(st)) {
      B.skipTurn(u);
      continue;
    }
    if (!pvp && u.side === "enemy") {
      check(B.enemyAct(st, u));
      continue;
    }
    const item = B.autoGear(st, u);
    if (item) check(B.castGear(st, u, item.id, item.target));
    if (B.outcome(st)) break;
    const normal=choose && u.side==='ally'?choose(st,u):B.autoChoice(st,u),a=tactic?tactic(B,st,u,normal):normal;
    check(
      B.act(st, u, a.kind, B.needsTarget(u, a.kind) ? a.target : undefined),
    );
  }
  const win = B.outcome(st) === "win";
  return {
    win,
    ko: lost || B.allies(st).some(x=>!x.alive),
    perfect:
      win &&
      !lost &&
      st.cycle <= 8 &&
      B.allies(st).filter((x) => x.alive).length === 3,
    turns: st.cycle,
  };
}
export function duel(G, t, opponents, seed) {
  const B = G.BC;
  function units(team, side) {
    return team.map((c) => {
      const ch = G.CHAR_BY_ID[c.id],
        u = B.ally(G.allyBase(ch, c.lv, c.stars), ch);
      u.key = side[0] + c.id;
      u.side = side;
      u.team = Number(side === "enemy");
      u.maxHp *= 3;
      u.hp = u.maxHp;
      G.withLk(u,c.lk||[],c.aw,c.awakened);
      return u;
    });
  }
  const allies = units(t, "ally"),
    enemies = units(
      opponents,
      "enemy",
    );
  allies.forEach((u,i)=>G.gearUp(u,t[i].g));
  enemies.forEach((u,i)=>G.gearUp(u,opponents[i].g));
  G.applyBonuses(allies, enemies);
  G.applyBonuses(enemies, allies);

  const st = B.create({ allies, enemies }, B.seeded(seed));
  if (seed % 2) st.units = [...enemies, ...allies];
  return st;
}
function versus(G,t,opponents,seed){
  return +auto(G,duel(G,t,opponents,seed),true).win;
}
export function scenes(G, opt) {
  if (opt.mode === "tower") return [{ title: "Tour de l’infini" }];
  if (opt.mode === "raid")
    return G.RAIDS.filter((r) => r.id === opt.world).map((x) => ({
      title: x.name,
      id: x.id,
    }));
  if (opt.mode === "arena") {
    if((opt.enemyGear?.some(Boolean)||opt.enemyStats?.some(x=>x.second))&&!opt.enemy?.some(Boolean))throw Error('Choisis trois adversaires pour appliquer les modules.');
    if(opt.enemy?.some(Boolean)){
      const team=opt.enemy.map((id,i)=>{
       if(!G.CHAR_BY_ID[id]||G.CHAR_BY_ID[id].r!=='M')throw Error('Sélectionne les trois adversaires.');
       return observed(G,id,opt.enemyStats?.[i],[opt.enemyGear?.[i],opt.enemyStats?.[i]?.second]);
      });
      if(team.length!==3||!valid(G,team,opt.cap,true))throw Error('Adversaire invalide, vérifie les rôles, les doublons et le plafond.');
      const links=G.linkPlan(opt.enemy,{}).kept;
      return [{title:'Adversaire choisi',team:team.map(c=>({...c,lk:links[c.id].map(G.linkKey)}))}];
    }
    const panels=G.GUARDIANS.map((x,i)=>({title:'Gardien '+(i+1),ids:x.team}));
    const ids=Object.values(G.CHAR_BY_ID).filter(c=>c.r==='M'&&!c.prototype).sort((a,b)=>b.pw-a.pw||a.id-b.id).map(c=>c.id);
    const seen=new Set(panels.map(x=>x.ids.join()));
    for(let i=0;i<ids.length&&panels.length<48;i++){
      const team=[ids[i],ids[(i*7+1)%ids.length],ids[(i*13+2)%ids.length]];
      if(new Set(team.map(id=>G.baseCardId(id))).size!==3||G.pvpRoleOver(team)||G.teamPowerSum(team)>opt.cap||seen.has(team.join()))continue;
      seen.add(team.join());panels.push({ids:team,title:team.map(id=>G.CHAR_BY_ID[id].n).join(' / ')});
    }
    const result=[];
    const gear=G.GEAR.filter(m=>m.on);
    for(const [j,panel] of panels.entries()){
     const team=panel.ids.map(id=>({id,lv:99,stars:0,slots:1,base:G.baseCardId(id),g:[]}));
     const active=G.linkPlan(panel.ids,{}).kept;
     for(const c of team)c.lk=active[c.id].map(G.linkKey);
     result.push({...panel,team});
     if(!gear.length)continue;
     let geared=team;
     for(let i=0;i<3;i++)for(let k=0;k<gear.length;k++){
      const m=gear[(j+i+k)%gear.length];
      const next=geared.map((c,b)=>b===i?{...c,g:[{id:m.id,r:3,lv:G.gearLvMax(3),name:m.name}]}:c);
      if(valid(G,next,opt.cap,true)){geared=next;break}
     }
     if(geared!==team)result.push({...panel,team:geared,title:panel.title+' · équipé'});
    }
    return result;
  }
  const w = G.WORLDS.find((w) => w.id === opt.world);
  return G.openFights(w, Date.now()).map((x) => ({
    title: x.t,
    id: x.id,
    x: G.inNm(G.inMode(x, opt.difficulty), opt.nightmare),
  }));
}
export function scopeLinks(G,ids){
 const original=G.LINKS.slice();
 const bases=new Set(ids.flatMap(id=>[id,G.baseCardId(id)]));
 const kept=original.filter(l=>l.ids.some(id=>bases.has(id)));
 G.LINKS.splice(0,G.LINKS.length,...kept);
 return ()=>{G.LINKS.splice(0,G.LINKS.length,...original)};
}

export function* search(G,s,opt,previous,peers=[],memo=null,seeds=[],proposals=[]){
 // Only restrict when both rosters are known. Keep engine ordering.
 const fixed=opt.mode==='arena'&&opt.enemy?.length===3&&opt.enemy.every(Boolean);
 if(!fixed&&opt.mode!=='tower')return yield* fullSearch(G,s,opt,previous,peers,memo,seeds,proposals);
 const ids=inspect(G,s).cards.map(c=>c.id);
 const restore=scopeLinks(G,fixed?ids.concat(opt.enemy):ids);
 try{return yield* fullSearch(G,s,opt,previous,peers,memo,seeds,proposals)}finally{restore()}
}

function* fullSearch(G,s,opt,previous,peers,memo,seeds,proposals){
 const retrain=opt.mode==='arena'&&opt.enemy?.every(Boolean)&&opt.enemy.length===3;
 const r=previous|| (yield* rank(G,s,opt,memo,seeds,proposals));
 const prior=peers.find(x=>x.sameContext);
 if(prior?.team===JSON.stringify(retrain?r.counters[0].t:r.podium[0].t)){
   if(prior.learned)r.learned=prior.learned;
   if(prior.tactics)r.tactics=prior.tactics;
 }
 peers=peers.filter(x=>!x.sameContext);
 if(retrain){
  const c=r.counters[0],opponent=scenes(G,{...opt,cap:G.powerCap(s)})[0];
  const iter=trainDuel(seed=>duel(G,c.t,opponent.team,seed),st=>auto(G,st,true),G.BC,r.learned,peers);
  for(let a=iter.next();;a=iter.next()){
   if(a.done)return {...r,learned:a.value,reusedSearch:!!previous};
   yield a.value;
  }
 }
 if(opt.practice&&['raid','tower'].includes(opt.mode)){
  const team=r.podium[0].t;
  const partners=opt.mode==='raid'?partnerRoster(G,opt.partners,opt.players).map(({id},i)=>{
    const stats=opt.partnerStats?.[i];return observed(G,id,stats,[stats?.first,stats?.second]);
  }):[];
  const evaluate=(rule,seed)=>opt.mode==='raid'?+playRaid(G,team,opt.world,seed,false,opt.players,partners,rule):
   climb(G,G.BC,team,seed,rule==='auto'?null:(...args)=>move(...args,rule));
  const tactics=yield* train({mode:opt.mode,team,previous:r.tactics,peers:peers.map(p=>p.tactics).filter(Boolean),evaluate});
  return {...r,opt,tactics,reusedSearch:!!previous};
 }
 return {...r,opt,reusedSearch:!!previous};
}
export function regularity(floors){
 const sorted=[...floors].sort((a,b)=>a-b);
 return sorted[Math.floor(sorted.length/10)];
}
export function partnerRoster(G,ids,players){
 if(!ids?.some(Boolean))return [];
 if(ids.length!==(players-1)*3||ids.some(id=>!G.CHAR_BY_ID[id]||G.CHAR_BY_ID[id].r!=='M')||
   new Set(ids.map(id=>G.baseCardId(id))).size!==ids.length)throw Error('Complète les trios partenaires sans doublon ou laisse toutes les cartes vides.');
 return ids.map(id=>({id,lv:99,stars:0,g:[]}));
}
function* rank(G, s, opt, memo, seeds=[],proposals=[]) {
  const { cards, cap, catalog, inventory } = inspect(G, s),
    list = scenes(G, {...opt,cap}),
    pvp = opt.mode === "arena";
  const partners=opt.mode==='raid'?partnerRoster(G,opt.partners,opt.players).map(({id},i)=>{
    const stats=opt.partnerStats?.[i];return observed(G,id,stats,[stats?.first,stats?.second]);
  }):[];
  for(let i=0;i<partners.length;i+=3)if(!valid(G,partners.slice(i,i+3),Infinity))throw Error('Modules incompatibles dans le trio partenaire.');
  const banned=new Set(partners.map(c=>G.baseCardId(c.id)));
  if (!list.length) throw Error("Aucun combat ouvert.");
  if (["stock","equipped"].includes(opt.gear) && !inventory)
    throw Error(
      "Inventaire absent. Importe le Sanctuaire ou choisis À farmer.",
    );
  const available =
    opt.gear === "stock"
      ? inventory?.flatMap((m) =>
          catalog
            .filter((x) => x.id === m.id && x.r === m.r)
            .map((x) => ({ ...x, lv: m.lv, stockId: m.uid })),
        )
      : opt.gear === "farm"
        ? catalog
        : [];
  // Index the same links as the engine for each trio. Restrict only in PvE.
  const equipped=opt.gear==='equipped'?new Map(inventory.map(x=>[String(x.uid),x])):null;
  const original = G.LINKS.slice(),
    byId = new Map();
  for (const l of original)
    for (const id of l.ids) {
      if (!byId.has(id)) byId.set(id, []);
      byId.get(id).push(l);
    }
  let prev = "";
  function focus(t) {
    if (opt.mode !== "campaign") return;
    const key = t.map((c) => c.id).join();
    if (prev === key) return;
    prev = key;
    const group = new Set(t.flatMap((c) => byId.get(c.base) || []));
    G.LINKS.splice(
      0,
      G.LINKS.length,
      ...Array.from(group).sort((a, b) => a.i - b.i),
    );
  }
  try {
    let count = 0,
      total = 0;
    const learnedIds=new Set(proposals.map(ids=>[...ids].sort((a,b)=>a-b).join())),extras=[];
    const pool = [],
      n = cards.length;
    function grade(t, num, offset, final = false, scene = null) {
      focus(t);
      const cacheKey=memo?JSON.stringify([t,num,offset,final,scene?list.indexOf(scene):-1]):null;
      const cached=cacheKey&&memo.get(cacheKey);
      if(cached){memo.hit(num);return {...cached,t};}
      let hits=0;
      let sum = 0,
        turns = 0;
      const rows = [],floors=[];
      for (let i = 0; i < num; i++) {
        const j = final
          ? Math.floor(i / opt.trials)
          : Math.floor(
              (((i % Math.min(num, list.length)) + 0.5) * list.length) /
                Math.min(num, list.length),
            );
        const a = scene || list[j],
          seed =
            (Math.imul(i + 1, 1580030173) ^ Math.imul(offset, 2971215073)) >>>
            0;
        let value,raidResult;
        if (pvp) value = versus(G, t, a.team, seed);
        else if (opt.mode === "tower") value = climb(G, G.BC, t, seed);
        else if (opt.mode === "raid") {
          raidResult=playRaid(G,t,a.id,seed,true,opt.players,partners);
          value=Number(raidResult.gagne);
        }
        else {
          const result = auto(G, G.setupBattle(a.x, t, seed).st);
          value = +result.perfect;
          turns += result.win ? result.turns : 100;
        }
        if(opt.mode==='tower'){floors.push(value);if(opt.target>0&&value>=opt.target)hits++}
        sum += value;
        total++;
        if (final) {
          rows[j] ??= { title: a.title, id: a.x?.id, points: 0 };
          rows[j].points += value;
          if(pvp)rows[j].enemies=a.team.map(c=>({lv:c.lv,stars:c.stars,awakened:c.awakened,id:c.id,name:G.CHAR_BY_ID[c.id]?.n,img:G.CHAR_BY_ID[c.id]?.img,gear:c.g,links:c.lk}));
          if(opt.mode==='tower')(rows[j].floors??=[]).push(value);
          if(raidResult){
            const r=rows[j].raid??={units:[...t,...partners].map((c,i)=>({id:c.id,name:c.name||G.CHAR_BY_ID[c.id].n,owner:Math.floor(i/3),lv:c.lv,stars:c.stars,awakened:c.awakened,g:c.g,damage:0,breaks:0,guards:0})),profiles:{},damage:0,turns:0,breaks:0,guards:0,revives:0,hpGain:0,failures:{}};
            const p=r.profiles[raidResult.profile]??={wins:0,n:0};
            r.revives+=raidResult.revives;r.hpGain+=raidResult.hpGain;
            p.wins+=value;p.n++;r.damage+=raidResult.degats[0]||0;r.turns+=raidResult.tour||0;
            for(const [slot,unit] of r.units.entries()){
              const x=raidResult.parCarte['p'+unit.owner+'-'+slot];
              if(x){unit.damage+=x.degats;unit.breaks+=x.ruptures;unit.guards+=x.gardes}
            }
            for(const a of Object.values(raidResult.parCarte)){r.breaks+=a.ruptures;r.guards+=a.gardes}
            if(!value){const phase=String(1+(raidResult.stage||0));r.failures[phase]=(r.failures[phase]||0)+1}
          }
        }
      }
      const value = {
        t,
        score: opt.mode==='tower'&&opt.target===-1?regularity(floors)+sum/num/1000:opt.mode==="tower"&&opt.target>0?hits/num+sum/num/1000000:sum/num,
        turns: turns / num,
        rows,
        num,
        coverage: final
          ? rows.filter((x) => x.points >= 0.9 * opt.trials).length /
            list.length
          : 0,
      };
      if(cacheKey){const stored={...value};delete stored.t;memo.set(cacheKey,stored);}
      return value;
    }
    const order = (a, b) => b.score - a.score || a.turns - b.turns;
    const progress = (step, i, max) => ({ step, i, max, total });
    // Use paired seeds for bare and equipped variants before pruning.
    const max = (n * (n - 1) * (n - 2)) / 6;
    const seeded=seeds.map(ids=>ids.map(id=>cards.find(c=>c.id===id))).filter(t=>t.length===3&&t.every(Boolean)).map(t=>t.sort((a,b)=>cards.indexOf(a)-cards.indexOf(b)));
    const known=new Set(seeded.map(t=>t.map(c=>c.id).sort((a,b)=>a-b).join(',')));
    function* candidates(){yield* seeded;for(const t of combinations(cards))if(!known.has(t.map(c=>c.id).sort((a,b)=>a-b).join(',')))yield t;}
    for (const trio of candidates()) {
      count++;
      if (!trio.some(c=>banned.has(c.base))&&valid(G, trio, cap, pvp)) {
        focus(trio);
        const ids = trio.map((c) => c.id),
          plan = G.linkPlan(ids, s.lk || {});
        const t = trio.map((c) => ({
          ...c,
          lk: opt.mode==='raid'?[]:plan.kept[c.id].map(G.linkKey),
          g: [],
        }));
        const rounds=opt.mode==='tower'?1:opt.mode==='arena'&&!opt.enemy?.some(Boolean)?3:12;
        let pick=t;
        if(equipped){
          for(let k=0;k<3;k++){
            const mods=(s.gear.eq?.[t[k].id]||[]).map(uid=>equipped.get(String(uid))).filter(Boolean);
            for(const m of mods){
              if(pick[k].g.length>=pick[k].slots)break;
              const item={...m,name:G.GEAR.find(g=>g.id===m.id)?.name,grade:G.GEAR_RAR_NAME[m.r]};
              const candidate=pick.map((c,i)=>i===k?{...c,g:[...c.g,item]}:c);
              if(valid(G,candidate,cap,pvp))pick=candidate;
            }
          }
        }
        let tested=grade(pick,rounds,1);
        if(available.length){
          let draft=t;
          for(let k=0;k<3;k++)for(let slot=0;slot<draft[k].slots;slot++){
            if(draft[k].g.length!==slot)break;
            for(let offset=0;offset<Math.min(available.length,12);offset++){
              const item=available[(count*5+k+slot*7+offset)%available.length];
              const candidate=draft.map((c,i)=>k===i?{...c,g:[...c.g,item]}:c);
              if(valid(G,candidate,cap,pvp)){draft=candidate;break}
            }
          }
          if(draft!==t){
            const trial=grade(draft,rounds,1);
            if(order(trial,tested)<0)tested=trial;
          }
        }
        if(learnedIds.has([...ids].sort((a,b)=>a-b).join()))extras.push(tested);
        pool.push(tested);
        if (pool.length > 256) {
          pool.sort(order);
          pool.length = 96;
        }
      }
      if (count % 16 === 0 || opt.mode === "tower")
        yield progress("Sélection des trios", count, max);
    }
    if (!pool.length) throw Error("Aucun trio valide dans cette collection.");
    const short = pool.sort(order).slice(0, 48),
      tuned = [];
    // Never evict a normal finalist to admit a historical challenger.
    for(const x of extras)if(!short.includes(x))short.push(x);
    for (const [i, x] of short.entries()) {
      let best = grade(x.t, opt.mode === "tower" ? 3 : 32, 2);
      const replanned=G.linkPlan(x.t.map(c=>c.id),{}).kept;
      const linked=x.t.map(c=>({...c,lk:replanned[c.id].map(G.linkKey)}));
      if(opt.mode!=='raid'&&linked.some((c,j)=>c.lk.join()!==x.t[j].lk.join())){
        const alt=grade(linked,opt.mode==='tower'?3:32,2);
        if(order(alt,best)<0)best=alt;
      }
      if (available?.length) {
        for (let slot = 0; slot < 2; slot++)
          for (let k = 0; k < 3; k++) {
            const current = best.t;
            if (current[k].slots <= slot || current[k].g.length < slot)
              continue;
            for (const m of available) {
              if(current[k].g[slot]===m)continue;
              const t = current.map((c, index) =>
                index === k ? { ...c, g: [...c.g.slice(0,slot), m,...c.g.slice(slot+1)] } : c,
              );
              if (!valid(G, t, cap, pvp)) continue;
              const candidate = grade(t, opt.mode === "tower" ? 3 : 32, 2);
              if (order(candidate, best) < 0) best = candidate;
              if (opt.mode === "tower")
                yield progress("Modules", i, short.length);
            }
          }
      }
      tuned.push(best);
      yield progress("Modules et liens", i + 1, short.length);
    }
    const finalists = tuned.sort(order).slice(0, Math.min(8, tuned.length)),
      long = [];
    for (const [i, x] of finalists.entries()) {
      long.push(grade(x.t, opt.mode === "tower" ? 16 : 128, 3));
      yield progress("Demi-finale", i + 1, finalists.length);
    }
    const podium = [];
    for (const [i, x] of long.sort(order).slice(0, 3).entries()) {
      const rows = [];
      for (let j = 0; j < list.length; j++) {
        const a = list[j];
        const result = grade(x.t, opt.trials, 1000 + j, true, a);
        rows.push(result.rows[0]);
        yield progress(
          "Finale · " + a.title,
          i * list.length + j + 1,
          Math.min(3, long.length) * list.length,
        );
      }
      podium.push({
        steady:opt.mode==='tower'?regularity(rows[0].floors):0,
        targetRate:opt.mode==="tower"&&opt.target>0?rows[0].floors.filter(f=>f>=opt.target).length/opt.trials:0,
        t: x.t,
        rows,
        score:
          rows.reduce((v, r) => v + r.points, 0) / list.length / opt.trials,
        coverage:
          rows.filter((r) => r.points >= 0.9 * opt.trials).length / list.length,
      });
    }
    podium.sort(
      (a, b) => (opt.mode==="tower"&&opt.target===-1?b.steady-a.steady:0)||b.targetRate-a.targetRate||
        (opt.mode === "campaign" ? b.coverage - a.coverage : 0) ||
        b.score - a.score,
    );
    // Remove one item at a time with the same final seeds and teammates.
    const leader = podium[0],
      impacts = [];
    {
      for (const [k, c] of leader.t.entries())
        for (const item of c.g) {
          const changed = leader.t.map((other, i) =>
            i === k ? { ...other, g: c.g.filter((m) => m !== item) } : other,
          );
          let points = 0;
          for (const [j, a] of list.entries()) {
            points += grade(changed, opt.trials, 1000 + j, true, a).rows[0]
              .points;
            yield progress(
              "Comparaison " + item.name + " · " + a.title,
              j + 1,
              list.length,
            );
          }
          impacts.push({
            id: c.id,
            item,
            delta: leader.score - points / (opt.trials * list.length),
          });
        }
    }
    const counters=[];
    if(pvp){
      const difficult=list.map((a,j)=>({j,a,picks:long.map(x=>x.t)})).sort((a,b)=>leader.rows[a.j].points-leader.rows[b.j].points).slice(0,8);
      for(const {a,j,picks} of difficult){
        const score=(t,offset,num)=>grade(t,num,offset,false,a).score;
        const chosen=picks.map(t=>({t,p:score(t,4000+j,32)})).sort((a,b)=>b.p-a.p)[0].t;
        const n=Math.max(128,opt.trials),p=score(chosen,6000+j,n),baseline=chosen===leader.t?p:score(leader.t,6000+j,n);
        const t=p>baseline?chosen:leader.t;
        const opening=recommend(seed=>duel(G,t,a.team,seed),st=>auto(G,st,true),G.BC,list.length===1?128:48);
        total+=opening.trials;
        counters.push({j,t,p:Math.max(p,baseline),baseline,n,opening});
        yield progress('Contres et ouvertures',counters.length,difficult.length);
      }
    }
    return {
      counters,
      policy:'auto-6.9.5',
      podium,
      total,
      count,
      opt,
      impacts: impacts.sort((a, b) => b.delta - a.delta),
    };
  } finally {
    G.LINKS.splice(0, G.LINKS.length, ...original);
  }
}

export function* sanctuary(G,s,opt){
 const info=inspect(G,s);
 if(!Array.isArray(s.gear?.items))throw Error('Importe une sauvegarde contenant le stock du Sanctuaire.');
 const state=G.gearState(structuredClone(s)),stock=state.items||[],eq=state.eq||{};
 const byUid=new Map(stock.map(m=>[String(m.uid),m]));
 const current=ids=>{
  const plan=G.linkPlan(ids,s.lk||{}).kept;
  return ids.map(id=>{
   const c=info.cards.find(x=>x.id===id);
   if(!c)throw Error('Une carte du trio n’est plus dans ta collection.');
   return {...c,lk:plan[id].map(G.linkKey),g:(eq[id]||eq[String(id)]||[]).map(uid=>byUid.get(String(uid))).filter(Boolean).map(m=>({...m,name:G.GEAR_BY_ID[m.id]?.name||m.id,grade:G.GEAR_RAR_NAME[m.r]}))};
  });
 };
 const requested=Array.isArray(opt.contexts)?opt.contexts:[];
 const prepared=[],skipped=[];
 let total=0;
 for(const raw of requested){
  if(!['campaign','tower','raid','arena'].includes(raw.mode)||!Array.isArray(raw.ids)||raw.ids.length!==3)continue;
  const ids=raw.ids.map(Number);
  if(new Set(ids).size!==3||ids.some(id=>!info.cards.some(c=>c.id===id)))continue;
  try{
   const team=current(ids),sceneOpt={...raw,cap:info.cap},pool=scenes(G,sceneOpt);
   if(!pool.length){skipped.push(raw.name||raw.mode+' · aucun combat ouvert');continue}
   const partners=raw.mode==='raid'?partnerRoster(G,raw.partners,raw.players||3).map(({id},i)=>{
    const stats=raw.partnerStats?.[i];return observed(G,id,stats,[stats?.first,stats?.second]);
   }):[];
   const check=t=>valid(G,t,info.cap,raw.mode==='arena');
   if(!check(team)){skipped.push(raw.name||raw.mode+' · équipement invalide');continue}
   function measure(t,n,offset){
    const values=[],restore=['tower','campaign'].includes(raw.mode)?scopeLinks(G,t.map(c=>c.id)):null;
    try{
     for(let i=0;i<n;i++){
      const a=pool[(Math.floor((i+.5)*pool.length/n)+offset*19)%pool.length],seed=(offset*100000+i*7919)>>>0;
      const val=raw.mode==='arena'?versus(G,t,a.team,seed):raw.mode==='tower'?climb(G,G.BC,t,seed):
       raw.mode==='raid'?Number(playRaid(G,t,a.id,seed,false,raw.players||3,partners)):Number(auto(G,G.setupBattle(a.x,t,seed).st).perfect);
      values.push(val);total++;
     }
    }finally{restore?.()}
    return values;
   }
   prepared.push({mode:raw.mode,label:raw.name||raw.mode,team,check,measure});
  }catch(e){skipped.push((raw.name||raw.mode)+' · '+e.message)}
 }
 if(!prepared.length)throw Error('Aucun trio exploitable. Lance au moins un calcul dans Campagne, Tour, Raids ou Arène, ou connecte ton équipe actuelle.');
 const balance={...state,eq};
 const iter=adviseGlobal(G,prepared,stock,balance,eq);
 for(let a=iter.next();;a=iter.next()){
  if(a.done)return {...a.value,total,opt,skipped};
  yield {...a.value,total};
 }
}
