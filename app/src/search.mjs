import {train,move} from './tactics.mjs';
import {observed} from './roster.mjs';
import {worldArenaProfile,worldArenaCards,worldCandidates,worldCombinationCount,worldTrialAccounting,worldSummary,wilson,worldTrialPlan,worldFixedBatches,splitWorldPanels,diverseWorldRows,worldReferenceCompositions,worldLinkVariants,worldLinkDetails} from './arena-world.mjs';
import {pairedCardResult,rankCardResults,styleRankings,gearVariants,jointUpgradePlans} from './arena-insights.mjs';
import {trainDuel} from './learner.mjs';
import {recommend} from './opening.mjs';

// Explicitly isolate the inherited PvP HP assumption so it can be calibrated without editing combat code in several places.
export const ARENA_RULES = Object.freeze({
  hpMultiplier: 3,
  hpMultiplierStage: 'before-links-and-modules',
  verifiedAgainstLiveGame: false,
  source: 'inherited-6.12.9',
});
import { climb } from "./tower.mjs";
import { playRaid } from "./raid.mjs";
function staticRosterRarity(card) {
  const appearance = card?.appearanceRarity;
  if (["MR", "LR-X", "LR", "UR-X", "UR", "SSR-X", "SSR"].includes(appearance)) return appearance;
  const base = ({ M: "LR", L: "UR", E: "SSR" })[card?.r];
  return base ? base + (card.awakenX ? "-X" : "") : null;
}

export function rosterCards(G, s, roster = "owned", mode = null) {
  if (!s?.owned || Array.isArray(s.owned) || typeof s.owned !== "object")
    throw Error("Export sans collection. Utilise le bouton Enregistrer du guide.");
  if (!["owned", "global"].includes(roster)) throw Error("Périmètre de collection invalide.");
  const owned = new Set(Object.keys(s.owned).filter(id => s.owned[id] > 0).map(Number));
  const ids = roster === "global" ? Object.keys(G.CHAR_BY_ID || {}).map(Number) : [...owned];
  const cards = [];
  for (const id of ids) {
    const x = G.CHAR_BY_ID[id], has = owned.has(id);
    if (!x || x.prototype || (mode === "raid" && x.raidExclusive) || (roster === "owned" && !has)) continue;
    let rarity = staticRosterRarity(x);
    if (has) {
      try { rarity = G.cardRarityForOwner(x, s)?.name || rarity; } catch {}
    }
    if (!["MR", "LR-X", "LR"].includes(rarity)) continue;
    const awakened = roster === "global"
      ? rarity === "LR-X"
      : (G.cardIsAwakened(s, id) || !!s.eveil?.cartes?.includes(id) || rarity.endsWith("-X"));
    const level = roster === "global" ? 99 : (s.lv?.[id]?.l || 1);
    cards.push({
      id,
      name: x.n,
      img: x.img,
      rarity,
      base: G.baseCardId(id),
      awakened,
      aw: roster === "global" ? 0 : (s.eveil?.aw ?? G.withAwOf?.(s,[{id}])?.[0]?.aw ?? 0),
      slots: G.gearSlots(awakened),
      stars: roster === "global" ? 0 : (has ? (s.stars?.[id] || 0) : 0),
      lv: awakened ? 100 : level,
      level,
      owned: has,
      power: G.cardPower(id),
    });
  }
  return cards;
}

export function inspect(G, s, opt = {}) {
  const world=opt.mode==="arena"&&opt.roster==="global";
  if(world)s=worldArenaProfile();
  const rosterCardsAll = world?worldArenaCards(G):rosterCards(G, s, opt.roster || "owned", opt.mode);
  const selectedIds = Array.isArray(opt.cards) && opt.cards.length ? [...new Set(opt.cards.map(Number))] : null;
  if (selectedIds && (selectedIds.length !== 3 || selectedIds.some(id => !Number.isSafeInteger(id) || id <= 0)))
    throw new Error("Le trio conseillé doit contenir exactement trois cartes distinctes.");
  const cards = selectedIds && !world ? rosterCardsAll.filter(card => selectedIds.includes(card.id)) : rosterCardsAll;
  if (selectedIds && !world && cards.length !== 3)
    throw new Error("Le trio conseillé n'est plus disponible dans ce périmètre de collection.");
  const catalog = G.GEAR.filter((m) => m.on).flatMap((m) =>
    [1, 2, 3].map((r) => {
      let shards = 0,
        frags = 0,
        lv = 0;
      const steps = [];
      for (; lv < G.gearLvMax(r); lv++) {
        const step = { from: lv, to: lv + 1, shards: G.gearUpCost({ r, lv }), frags: G.gearUpFrags({ r, lv }) };
        shards += step.shards;
        frags += step.frags;
        steps.push(step);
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
        steps,
      };
    }),
  );
  const inventory = Array.isArray(s.gear?.items)
    ? G.gearState(structuredClone(s)).items
    : null;
  return {
    cards,
    opponents:world?rosterCardsAll.map(c=>({id:c.id,name:c.name})):Object.values(G.CHAR_BY_ID).filter(c=>c.r==='M'&&!c.prototype).map(c=>({id:c.id,name:c.n})),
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
export function valid(G, t, cap, pvp = false, allowVariantDuplicates = false) {
  if(!Array.isArray(t)||t.length!==3||t.some(x=>!x||!Number.isSafeInteger(x.id)||x.id<=0)||Number.isNaN(cap))return false;
  const ids = t.map((x) => x.id);
  if (
    new Set(ids).size!==3 || (!allowVariantDuplicates && new Set(t.map((x) => x.base)).size !== 3) ||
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
    const u = B.nextActor(st);
    if(!u)break; // Unresolved is not a win; do not throw on a terminal/no-actor state.
    const turn = B.startTurn(st, u);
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
    if(B.outcome(st))break;
    if(!u.alive){B.skipTurn(u);continue;}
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
export function duel(G, t, opponents, seed, reverseOrder=seed%2===1) {
  const B = G.BC;
  function units(team, side) {
    return team.map((c) => {
      const ch = G.CHAR_BY_ID[c.id],
        u = B.ally(G.allyBase(ch, c.lv, c.stars), ch);
      u.key = side[0] + c.id;
      u.side = side;
      u.team = Number(side === "enemy");
      u.maxHp *= ARENA_RULES.hpMultiplier;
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
  if (reverseOrder) st.units = [...enemies, ...allies];
  return st;
}
function versus(G,t,opponents,seed){
  return +auto(G,duel(G,t,opponents,seed),true).win;
}
function worldTeamPower(G,t){
 const ids=t.map(c=>c.id),items=[],eq={};
 for(const c of t)for(const [slot,m] of (c.g||[]).entries()){
   const uid=items.length+1;items.push({...m,uid});
   if(G.gearPlace(items,eq,c.id,slot,uid,c.slots))throw Error('Équipement mondial invalide');
 }
 return G.teamPowerSum(ids)+G.gearPower({items,eq},ids);
}
function worldVersus(G,t,enemy,seed,swap,details=false,reverseOrder=false){
 const st=duel(G,swap?enemy:t,swap?t:enemy,seed,reverseOrder);auto(G,st,true);
 const outcome=G.BC.outcome(st),resolved=['win','lose','loss','defeat'].includes(outcome),win=Number(resolved&&(swap?outcome!=='win':outcome==='win'));
 if(!details)return {win,unresolved:Number(!resolved)};
 const units=swap?G.BC.enemies(st):G.BC.allies(st),hp=units.reduce((s,u)=>s+(u.alive?Math.max(0,Math.min(1,u.hp/Math.max(1,u.maxHp))):0),0)/Math.max(1,units.length);
 return {win,unresolved:Number(!resolved),fast:Number(win&&st.cycle<=8),hp,turns:Number.isFinite(st.cycle)?st.cycle:0};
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
      const globalIds=opt.roster==='global'?new Set(worldArenaCards(G).map(c=>c.id)):null;
      const team=opt.enemy.map((id,i)=>{
       if(!G.CHAR_BY_ID[id]||G.CHAR_BY_ID[id].prototype||(globalIds?!globalIds.has(Number(id)):G.CHAR_BY_ID[id].r!=='M'))throw Error('En Arène mondiale, sélectionne uniquement des cartes MR, LR-X ou LR.');
       return observed(G,id,opt.enemyStats?.[i],[opt.enemyGear?.[i],opt.enemyStats?.[i]?.second]);
      });
      if(team.length!==3||!valid(G,team,opt.cap,true,opt.roster==='global'))throw Error('Adversaire invalide, vérifie les rôles, les doublons et le plafond.');
      const links=G.linkPlan(opt.enemy,{}).kept;
      return [{title:'Adversaire choisi',team:team.map(c=>({...c,lk:links[c.id].map(G.linkKey)}))}];
    }
    if(opt.roster==='global'){
      const cards=worldArenaCards(G),byId=new Map(cards.map(c=>[c.id,c])),panels=[],panelKeys=new Set();
      const pushPanel=(ids,title,source,observations=0)=>{
        const raw=ids.map(id=>byId.get(Number(id)));
        if(raw.length!==3||raw.some(x=>!x)||!valid(G,raw,opt.cap,true,true))return;
        const key=raw.map(c=>c.id).sort((a,b)=>a-b).join(',');
        if(panelKeys.has(key))return;
        panelKeys.add(key);
        const plan=G.linkPlan(raw.map(c=>c.id),{}).kept;
        const team=raw.map(c=>({...c,lk:(plan[c.id]||[]).map(G.linkKey),g:[]}));
        panels.push({title,team,source,observations});
      };
      for(const row of opt.observedOpponents||[]){
        const ids=(row.ids||[]).map(Number);
        const names=ids.map(id=>byId.get(id)?.name||String(id));
        pushPanel(ids,'Observé · '+row.matches+' match(s) · '+names.join(' / '),'observed',row.matches);
      }
      for(const ids of opt.referenceCompositions?.teams||[]){
        const names=ids.map(id=>byId.get(Number(id))?.name||String(id));
        pushPanel(ids,'Repère · '+names.join(' / '),'reference');
      }
      const candidates=worldCandidates(cards,t=>valid(G,t,opt.cap,true,true),3,29,{links:G.LINKS,allowVariantDuplicates:true});
      const generated=candidates.filter(t=>!panelKeys.has(t.map(c=>c.id).sort((a,b)=>a-b).join(',')));
      const observedCount=panels.filter(x=>x.source==='observed').length;
      const referenceCount=panels.filter(x=>x.source==='reference').length;
      const validationNeeded=Math.max(0,24-observedCount-referenceCount);
      const n=Math.min(12+validationNeeded+12,generated.length);
      for(let j=0;j<n;j++){
        const raw=generated[Math.floor((j+.5)*generated.length/n)];
        pushPanel(raw.map(c=>c.id),raw.map(c=>c.name).join(' / '),'generated');
      }
      return panels;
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
      if(valid(G,next,opt.cap,true,false)){geared=next;break}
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
 if(opt.mode==='arena'&&opt.roster==='global')s=worldArenaProfile();
 // Only restrict when both rosters are known. Keep engine ordering.
 const fixed=opt.mode==='arena'&&opt.enemy?.length===3&&opt.enemy.every(Boolean);
 if(!fixed&&opt.mode!=='tower')return yield* fullSearch(G,s,opt,previous,peers,memo,seeds,proposals);
 const ids=inspect(G,s,opt).cards.map(c=>c.id);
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
  const { cards, cap, catalog, inventory } = inspect(G, s, opt),
    pvp = opt.mode === "arena",
    world = pvp && opt.roster === "global",
    globalPve = opt.roster === "global" && ["tower", "raid"].includes(opt.mode),
    teamCap = opt.mode === "raid" ? Infinity : cap,
    referenceCompositions = world ? worldReferenceCompositions(cards) : null,
    panels = scenes(G, {...opt,cap,referenceCompositions}),
    worldRanking = world && !opt.enemy?.some(Boolean);
  const split=worldRanking?splitWorldPanels(panels):{screen:panels,ranking:panels,audit:[]};
  const holdout=worldRanking&&split.ranking.length>=4&&split.ranking.some(x=>x.source==='observed'||x.source==='generated');
  const list=split.ranking,screenList=split.screen,auditList=split.audit;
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
  // Do not suggest stealing an equipped item from a known other-mode team.
  const protectedIds=new Set([...(s.pve?.team||[]),...(s.tower?.team||[]),...(s.raid?.team||[])].map(Number));
  const protectedStock=new Set([...protectedIds].flatMap(id=>(s.gear?.eq?.[id]||[]).map(String)));
  const available =
    opt.gear === "stock"
      ? inventory?.filter(m=>!pvp||!protectedStock.has(String(m.uid))).flatMap((m) =>
          catalog
            .filter((x) => x.id === m.id && x.r === m.r)
            .map((x) => ({ ...x, lv: m.lv, stockId: m.uid })),
        )
      : opt.gear === "farm"
        ? (world?catalog.map(({id,r,lv,name,grade,desc,passive})=>({id,r,lv,name,grade,desc,passive})):catalog)
        : [];
  // Index module effects once, not for each slot of each finalist.
  const optionKeys=new Set(),slotOptions=pvp?available.slice().sort((a,b)=>b.lv-a.lv||b.r-a.r).filter(m=>{const key=JSON.stringify([m.id,m.r,m.lv,m.stockId]);if(optionKeys.has(key))return false;optionKeys.add(key);return true;}):available;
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
      total = 0,
      reusedWorldTrials = 0;
    const strategicSeeds=worldRanking?(referenceCompositions?.teams||[]):[];
    const learnedIds=new Set([...proposals,...strategicSeeds].map(ids=>[...ids].sort((a,b)=>a-b).join())),extras=[];
    let linkPlansTested=0,moduleVariantsTested=0;
    const trialAccounting=world?worldTrialAccounting():null;
    const pool = [],
      n = cards.length;
    function fixedWorld(t,enemy,num,offset){
      const r=worldFixedBatches(t,enemy,num,offset,(seed,swap,reverse)=>worldVersus(G,t,enemy,seed,swap,true,reverse),memo?.world);
      total+=r.newTrials;reusedWorldTrials+=r.reusedTrials;memo?.hit(r.reusedTrials);trialAccounting?.record(t,r.newTrials,r.reusedTrials);return r;
    }
    function grade(t, num, offset, final = false, scene = null) {
      focus(t);
      if(worldRanking&&scene){
        const r=fixedWorld(t,scene.team,num,offset);
        const rows=final?[{title:scene.title,source:scene.source||'generated',observations:scene.observations||0,id:scene.x?.id,points:r.wins,n:r.n,unresolved:r.unresolved,fast:r.fast,hp:r.hp,turns:r.turns,enemies:scene.team.map(c=>({lv:c.lv,stars:c.stars,awakened:c.awakened,id:c.id,name:G.CHAR_BY_ID[c.id]?.n,img:G.CHAR_BY_ID[c.id]?.img,gear:c.g,links:c.lk}))}]:[];
        return {t,score:r.wins/num,turns:0,rows,num,unresolved:r.unresolved,coverage:final&&r.wins>=.9*opt.trials?1/list.length:0};
      }
      const cacheKey=memo?JSON.stringify([t,num,offset,final,scene?list.indexOf(scene):-1]):null;
      const cached=cacheKey&&memo.get(cacheKey);
      if(cached){memo.hit(num);if(world){reusedWorldTrials+=num;trialAccounting.record(t,0,num);}return {...cached,t};}
      let hits=0;
      let sum = 0,
        turns = 0;
      const rows = [],floors=[];
      const field=final||scene?list:screenList;
      for (let i = 0; i < num; i++) {
        const wp=world?worldTrialPlan(i,num,field.length,!!scene||final):null;
        const j = final
          ? Math.floor(i / opt.trials)
          : wp?wp.index
          : Math.floor(
              (((i % Math.min(num, field.length)) + 0.5) * field.length) /
                Math.min(num, field.length),
            );
        const a = scene || field[j],
          seed =
            (Math.imul(i + 1, 1580030173) ^ Math.imul(offset, 2971215073)) >>>
            0;
        let value,raidResult,unresolved=0,worldMetrics;
        if(world){const r=worldVersus(G,t,a.team,seed,wp.swap,final,wp.reverse);value=r.win;unresolved=r.unresolved;worldMetrics=r;}
        else if (pvp) value = versus(G, t, a.team, seed);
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
          if(world){rows[j].n=(rows[j].n||0)+1;rows[j].unresolved=(rows[j].unresolved||0)+unresolved;
            rows[j].fast=(rows[j].fast||0)+worldMetrics.fast;rows[j].hp=(rows[j].hp||0)+worldMetrics.hp;rows[j].turns=(rows[j].turns||0)+worldMetrics.turns;}
          if(pvp&&!rows[j].enemies)rows[j].enemies=a.team.map(c=>({lv:c.lv,stars:c.stars,awakened:c.awakened,id:c.id,name:G.CHAR_BY_ID[c.id]?.n,img:G.CHAR_BY_ID[c.id]?.img,gear:c.g,links:c.lk}));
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
      trialAccounting?.record(t,num,0);
      return value;
    }
    const order = (a, b) => b.score - a.score || a.turns - b.turns;
    const progress = (step, i, max) => ({ step, i, max, total });
    // Use paired seeds for bare and equipped variants before pruning.
    const searchDiagnostics=world?{uniqueCandidatesExamined:0,legalCandidates:0,rejectedDuplicateBase:0,duplicateProposals:0,rejectedByRole:0,rejectedByPowerCap:0,rejectedByOtherRules:0}:null;
    const sampled = world
      ? worldCandidates(cards, t => {
          const ids=t.map(c=>c.id);
          if(G.pvpRoleOver(ids)){searchDiagnostics.rejectedByRole++;return false;}
          if(G.teamPowerSum(ids)>teamCap){searchDiagnostics.rejectedByPowerCap++;return false;}
          const ok=valid(G,t,teamCap,true,true);
          if(!ok)searchDiagnostics.rejectedByOtherRules++;
          return ok;
        }, opt.trials === 64 ? 4 : opt.trials === 256 ? 16 : 8, 29, {
          links:G.LINKS,seedTeams:[...(referenceCompositions?.teams||[]),...seeds,...proposals],
          anchors:referenceCompositions?.anchors||[],allowVariantDuplicates:true,diagnostics:searchDiagnostics
        })
      : globalPve
        ? worldCandidates(cards, t => valid(G, t, teamCap, false), opt.trials === 64 ? 8 : opt.trials === 256 ? 16 : 12, 53)
        : null;
    const covered=sampled?new Set(sampled.flatMap(t=>t.map(c=>c.id))):null;
    const cardIndex=new Map(cards.map((c,i)=>[c.id,{c,i}]));
    const seeded=[],seedKeys=new Set();
    // Historical trios are explicit challengers, not merely a filter on the new sample.
    for(const ids of [...seeds,...proposals]){
      if(!Array.isArray(ids)||ids.length!==3||new Set(ids).size!==3||ids.some(id=>!cardIndex.has(id)))continue;
      const t=ids.map(id=>cardIndex.get(id)).sort((a,b)=>a.i-b.i).map(x=>x.c);
      if(!valid(G,t,teamCap,pvp,world)||t.some(c=>banned.has(c.base)))continue;
      const key=t.map(c=>c.id).sort((a,b)=>a-b).join(',');if(seedKeys.has(key))continue;
      seedKeys.add(key);seeded.push(t);
      if(covered)for(const c of t)covered.add(c.id);
    }
    const known=seedKeys;
    const max=sampled?seeded.length+sampled.filter(t=>!known.has(t.map(c=>c.id).sort((a,b)=>a-b).join(','))).length:(n*(n-1)*(n-2))/6;
    function* candidates(){yield* seeded;for(const t of sampled??combinations(cards))if(!known.has(t.map(c=>c.id).sort((a,b)=>a-b).join(',')))yield t;}
    for (const trio of candidates()) {
      count++;
      if (!trio.some(c=>banned.has(c.base))&&valid(G, trio, teamCap, pvp,world)) {
        focus(trio);
        const ids = trio.map((c) => c.id),
          plan = G.linkPlan(ids, s.lk || {});
        const t = trio.map((c) => ({
          ...c,
          lk: opt.mode==='raid'?[]:plan.kept[c.id].map(G.linkKey),
          g: [],
        }));
        const rounds=opt.mode==='tower'?1:worldRanking?8:opt.mode==='arena'&&!opt.enemy?.some(Boolean)?3:12;
        let pick=t;
        if(equipped){
          for(let k=0;k<3;k++){
            const mods=(s.gear.eq?.[t[k].id]||[]).map(uid=>equipped.get(String(uid))).filter(Boolean);
            for(const m of mods){
              if(pick[k].g.length>=pick[k].slots)break;
              const item={...m,name:G.GEAR.find(g=>g.id===m.id)?.name,grade:G.GEAR_RAR_NAME[m.r]};
              const candidate=pick.map((c,i)=>i===k?{...c,g:[...c.g,item]}:c);
              if(valid(G,candidate,teamCap,pvp,world))pick=candidate;
            }
          }
        }
        let tested=grade(pick,rounds,1);
        if(available.length&&!worldRanking){
          let draft=t;
          for(let k=0;k<3;k++)for(let slot=0;slot<draft[k].slots;slot++){
            if(draft[k].g.length!==slot)break;
            for(let offset=0;offset<Math.min(available.length,12);offset++){
              const item=available[(count*5+k+slot*7+offset)%available.length];
              const candidate=draft.map((c,i)=>k===i?{...c,g:[...c.g,item]}:c);
              if(valid(G,candidate,teamCap,pvp,world)){draft=candidate;break}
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
          if(worldRanking)pool.splice(0,pool.length,...diverseWorldRows(pool,96,order));
          else{pool.sort(order);pool.length=96;}
        }
      }
      if (count % 16 === 0 || opt.mode === "tower")
        yield progress("Sélection des trios", count, max);
    }
    yield progress('Sélection des trios',count,max);
    if (!pool.length) throw Error("Aucun trio valide dans cette collection.");
    let short;
    if(worldRanking){
      const broad=diverseWorldRows(pool,96,order),refined=[];
      for(const [i,x] of broad.entries()){
        refined.push(grade(x.t,32,2));
        yield progress('Présélection approfondie',i+1,broad.length);
      }
      short=diverseWorldRows(refined,48,order);
    }else short=pool.sort(order).slice(0,48);
    const tuned=[];
    // Never evict a normal finalist to admit a historical challenger.
    const shortlistedKeys=new Set(short.map(y=>JSON.stringify(y.t)));
    for(const x of extras){const k=JSON.stringify(x.t);if(!shortlistedKeys.has(k)){shortlistedKeys.add(k);short.push(x);}}
    for (const [i, x] of short.entries()) {
      let best = grade(x.t, opt.mode === "tower" ? 3 : 32, 2);
      if(worldRanking){
        for(const kept of worldLinkVariants(G,x.t.map(c=>c.id),6)){
          const linked=x.t.map(c=>({...c,lk:kept[c.id]||[]}));
          const alt=grade(linked,32,2);linkPlansTested++;
          if(order(alt,best)<0)best=alt;
        }
      }else{
        const replanned=G.linkPlan(x.t.map(c=>c.id),{}).kept;
        const linked=x.t.map(c=>({...c,lk:replanned[c.id].map(G.linkKey)}));
        if(opt.mode!=='raid'&&linked.some((c,j)=>c.lk.join()!==x.t[j].lk.join())){
          const alt=grade(linked,opt.mode==='tower'?3:32,2);
          if(order(alt,best)<0)best=alt;
        }
      }
      if (available?.length) {
        for (let slot = 0; slot < 2; slot++)
          for (let k = 0; k < 3; k++) {
            const current = best.t;
            if (current[k].slots <= slot || current[k].g.length < slot) continue;
            for (const m of slotOptions) {
              if(current[k].g[slot]===m)continue;
              const t = current.map((c,index) =>
                index===k ? {...c,g:[...c.g.slice(0,slot),m,...c.g.slice(slot+1)]} : c,
              );
              if(!valid(G,t,teamCap,pvp,world))continue;
              moduleVariantsTested++;
              const candidate=grade(t,opt.mode==="tower"?3:32,2);
              if(order(candidate,best)<0)best=candidate;
              if(opt.mode==="tower")yield progress("Modules",i,short.length);
            }
          }
      }
      if(worldRanking){
        for(const kept of worldLinkVariants(G,best.t.map(c=>c.id),6)){
          const linked=best.t.map(c=>({...c,lk:kept[c.id]||[]}));
          const alt=grade(linked,32,2);linkPlansTested++;
          if(order(alt,best)<0)best=alt;
        }
      }
      if(pvp&&available.length){
        for(let pass=0;pass<2;pass++){
          const before=best;
          const variants=gearVariants(best.t,available,t=>valid(G,t,teamCap,true,world),{limit:worldRanking?48:32,protect:protectedStock});
          moduleVariantsTested+=variants.length;
          for(const v of variants){const trial=grade(v.t,32,2);if(order(trial,best)<0)best=trial;}
          if(best===before)break;
        }
      }
      tuned.push(best);
      yield progress("Modules et liens", i + 1, short.length);
    }
    const finalLimit=worldRanking?20:3;
    const finalists = tuned.sort(order).slice(0, Math.min(worldRanking?32:8, tuned.length)),
      long = [];
    for (const [i, x] of finalists.entries()) {
      long.push(grade(x.t, opt.mode === "tower" ? 16 : 128, 3));
      yield progress("Demi-finale", i + 1, finalists.length);
    }
    const podium = [];
    for (const [i, x] of long.sort(order).slice(0, finalLimit).entries()) {
      const rows = [];
      for (let j = 0; j < list.length; j++) {
        const a = list[j];
        const result = grade(x.t, opt.trials, 1000 + j, true, a);
        const row=result.rows[0];
        if(world){row.losses=row.n-row.points-row.unresolved;row.interval=wilson(row.points,row.n);}
        rows.push(row);
        yield progress(
          "Finale · " + a.title,
          i * list.length + j + 1,
          Math.min(finalLimit, long.length) * list.length,
        );
      }
      podium.push({
        steady:opt.mode==='tower'?regularity(rows[0].floors):0,
        targetRate:opt.mode==="tower"&&opt.target>0?rows[0].floors.filter(f=>f>=opt.target).length/opt.trials:0,
        t: world?worldLinkDetails(G,x.t):x.t,
        ...(world?{...worldSummary(rows),power:worldTeamPower(G,x.t),powerCap:cap,
          fastWinRate:rows.reduce((v,r)=>v+r.fast,0)/(list.length*opt.trials),
          remainingHp:rows.reduce((v,r)=>v+r.hp,0)/(list.length*opt.trials),avgTurns:rows.reduce((v,r)=>v+r.turns,0)/(list.length*opt.trials)}:{}),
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
    // Independent audit AFTER ranking. Never change rank or equipment based on this panel.
    if(auditList.length){
      for(const [i,row] of podium.entries()){
        const audit=[];
        for(const [j,scene] of auditList.entries()){
          const r=fixedWorld(row.t,scene.team,opt.trials,51000+j);
          audit.push({title:scene.title,n:r.n,points:r.wins,unresolved:r.unresolved});
          yield progress('Audit indépendant',i*auditList.length+j+1,podium.length*auditList.length);
        }
        row.audit={...worldSummary(audit),score:audit.reduce((n,x)=>n+x.points,0)/(audit.length*opt.trials)};
      }
    }
    // Separate head-to-head matrix: measured once per unordered pair, with both sides.
    // It does not replace the ranking against the independent validation opponents.
    const matrix=[];
    if(worldRanking){
      const size=podium.length,max=size*(size-1)/2;
      for(let i=0;i<size;i++)for(let j=i+1;j<size;j++){
        const a=podium[i].t,b=podium[j].t,n=opt.trials;
        const r=fixedWorld(a,b,n,97513);
        const row={n,wins:r.wins,losses:n-r.wins-r.unresolved,unresolved:r.unresolved,score:r.wins/n,interval:wilson(r.wins,n)};
        matrix.push({...row,a:i,b:j});
        yield progress('Matrice des affrontements',matrix.length,max);
      }
    }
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
    const upgrades=[],jointUpgrades=[];
    if(pvp&&!world&&inventory&&['stock','equipped'].includes(opt.gear)){
      // Actual stock only. Simulate one upgrade in isolation, report costs in separate currencies.
      for(const [k,c] of leader.t.entries())for(const [slot,item] of (c.g||[]).entries()){
        const uid=item.stockId??item.uid;if(uid==null||protectedStock.has(String(uid))||!inventory.some(m=>String(m.uid)===String(uid)&&m.id===item.id&&m.r===item.r&&m.lv===item.lv))continue;
        if(!Number.isInteger(item.lv)||item.lv>=G.gearLvMax(item.r))continue;
        const next=leader.t.map((other,i)=>i===k?{...other,g:other.g.map((m,j)=>j===slot?{...m,lv:m.lv+1}:m)}:other);
        if(!valid(G,next,teamCap,true,world))continue;
        const shards=G.gearUpCost({r:item.r,lv:item.lv}),frags=G.gearUpFrags({r:item.r,lv:item.lv});
        let wins=0;for(const [j,scene] of list.entries()){wins+=grade(next,opt.trials,1000+j,true,scene).rows[0].points;yield progress('Sanctuaire : amélioration isolée',j+1,list.length);}
        upgrades.push({id:c.id,slot,item,from:item.lv,to:item.lv+1,cost:{shards:Number.isFinite(shards)&&shards>=0?shards:null,frags:Number.isFinite(frags)&&frags>=0?frags:null},delta:wins/(opt.trials*list.length)-leader.score,n:opt.trials*list.length});
      }
      const plans=jointUpgradePlans(leader.t,upgrades,t=>valid(G,t,teamCap,true,world),s.gear||{});
      for(const [i,plan] of plans.entries()){
        let wins=0;
        for(const [j,scene] of list.entries()){
          wins+=grade(plan.t,opt.trials,1000+j,true,scene).rows[0].points;
          yield progress('Sanctuaire : investissement combiné',i*list.length+j+1,plans.length*list.length);
        }
        const n=opt.trials*list.length,delta=wins/n-leader.score;
        jointUpgrades.push({actions:plan.actions,cost:plan.cost,affordable:plan.affordable,n,wins,score:wins/n,baseline:leader.score,delta,interaction:delta-plan.actions.reduce((v,a)=>v+a.delta,0)});
      }
    }
    let cardInsights=null;
    if(worldRanking){
      // Fixed legal partner contexts. Modules off for both sides of each paired replacement.
      const bare=t=>{const ids=t.map(c=>c.id),plan=G.linkPlan(ids,{}).kept;return t.map(c=>({...c,g:[],lk:(plan[c.id]||[]).map(G.linkKey)}));};
      const contexts=[],contextKeys=new Set();
      const references=[...podium.slice(0,8).map(x=>x.t),...Array.from({length:Math.min(12,sampled.length)},(_,i)=>sampled[Math.floor(i*sampled.length/Math.min(12,sampled.length))])];
      for(const t of references)for(let slot=0;slot<3;slot++){
        const key=t.map(c=>c.id).join(',')+':'+slot;if(contextKeys.has(key))continue;contextKeys.add(key);contexts.push({base:bare(t),slot});
      }
      const opponents=list.length>1?[list[0],list[Math.floor(list.length/2)]]:[list[0]],trials=opt.trials===64?16:opt.trials===256?64:32,results=[];
      const appearances=new Map();for(const row of podium)for(const c of row.t)appearances.set(c.id,(appearances.get(c.id)||0)+1);
      for(const [index,c] of cards.entries()){
        let wins=0,referenceWins=0,unresolved=0,referenceUnresolved=0,n=0,used=0;const pairs=new Set();
        for(const [ctxIndex,ctx] of contexts.entries()){
          if(used>=3||ctx.base[ctx.slot].base===c.base)continue;
          const pair=ctx.base.filter((_,k)=>k!==ctx.slot).map(x=>x.base).sort((a,b)=>a-b).join(',');if(pairs.has(pair))continue;
          const candidate=bare(ctx.base.map((x,k)=>k===ctx.slot?c:x));if(!valid(G,candidate,teamCap,true,world))continue;
          pairs.add(pair);used++;
          for(const [j,scene] of opponents.entries()){
            const offset=81000+ctxIndex*31+j,ref=grade(ctx.base,trials,offset,false,scene),test=grade(candidate,trials,offset,false,scene);
            referenceWins+=Math.round(ref.score*trials);wins+=Math.round(test.score*trials);unresolved+=test.unresolved||0;referenceUnresolved+=ref.unresolved||0;n+=trials;
          }
        }
        results.push(pairedCardResult({id:c.id,name:c.name,rarity:c.rarity,img:c.img,wins,referenceWins,unresolved,referenceUnresolved,n,contexts:used,appearances:appearances.get(c.id)||0}));
        if(index%8===7||index===cards.length-1)yield progress('Tier list : remplacements appariés',index+1,cards.length);
      }
      cardInsights={...rankCardResults(results),style:styleRankings(podium),trials,opponents:opponents.map(x=>x.title),method:'Remplacement légal à coéquipiers identiques, sans modules pour les deux trios ; contexte et graines communs, jusqu’à trois paires. Le gain est conditionnel.'};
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
        total+=opening.trials;trialAccounting?.record(t,opening.trials,0);
        counters.push({j,t,p:Math.max(p,baseline),baseline,n,opening});
        yield progress('Contres et ouvertures',counters.length,difficult.length);
      }
    }
    return {
      counters,
      ...(worldRanking?{matrix,cardInsights}:{}),
      ...(pvp?{sanctuary:{protectedItems:protectedStock.size,upgrades:upgrades.sort((a,b)=>b.delta-a.delta),jointUpgrades:jointUpgrades.sort((a,b)=>b.delta-a.delta),method:'Recherche bornée : ajouts, retraits, transferts et échanges validés par les règles du moteur. Aucun transfert exécuté.',stockKnown:!!inventory}}:{}),
      policy:'auto-6.9.5',
      ...(world?{worldArena:{
        approximate:true,cardCount:cards.length,cardsCovered:covered.size,uncoveredCards:cards.filter(c=>!covered.has(c.id)).map(c=>c.id),
        candidateCount:count,searchCoverage:{
          rawCombinations:worldCombinationCount(cards.length),
          generatedProposals:searchDiagnostics?.generatedProposals||0,
          invalidShape:searchDiagnostics?.invalidShape||0,duplicateCardIds:searchDiagnostics?.duplicateCardIds||0,
          uniqueCandidatesExamined:searchDiagnostics?.uniqueCandidatesExamined||0,
          legalCandidatesFound:searchDiagnostics?.legalCandidates||0,
          rejectedDuplicateBase:searchDiagnostics?.rejectedDuplicateBase||0,
          rejectedByRules:(searchDiagnostics?.rejectedDuplicateBase||0)+(searchDiagnostics?.rejectedByRole||0)+(searchDiagnostics?.rejectedByPowerCap||0)+(searchDiagnostics?.rejectedByOtherRules||0),
          rejectedByRole:searchDiagnostics?.rejectedByRole||0,
          rejectedByPowerCap:searchDiagnostics?.rejectedByPowerCap||0,
          rejectedByOtherRules:searchDiagnostics?.rejectedByOtherRules||0,
          duplicateProposals:searchDiagnostics?.duplicateProposals||0,
          notExamined:worldCombinationCount(cards.length)==null?null:Math.max(0,worldCombinationCount(cards.length)-(searchDiagnostics?.uniqueCandidatesExamined||0)),
          exactLegalTrioCount:null,exhaustive:false,
          method:'Échantillonnage déterministe borné : liens natifs, franchises, ancrages et partenaires génériques. Les trios non examinés ne sont pas déclarés illégaux.'
        },
        simulations:{newDuels:total,reusedDuels:reusedWorldTrials,totalDuels:total+reusedWorldTrials,...trialAccounting.summary()},
        trainingOpponents:screenList.length,validationOpponents:list.length,auditOpponents:auditList.length,
        observedValidationOpponents:list.filter(x=>x.source==='observed').length,referenceValidationOpponents:list.filter(x=>x.source==='reference').length,
        syntheticValidationOpponents:list.filter(x=>x.source==='generated').length,referenceTeams:referenceCompositions?.teams.length||0,
        referenceCompositions:referenceCompositions?.groups||[],referenceAnchors:referenceCompositions?.anchorNames||[],
        linkPlansTested,moduleVariantsTested,holdout,cap,
        rulesVerification:{hpMultiplierApplied:ARENA_RULES.hpMultiplier,hpMultiplierStage:ARENA_RULES.hpMultiplierStage,hpMultiplierVerifiedAgainstLiveGame:ARENA_RULES.verifiedAgainstLiveGame,source:ARENA_RULES.source,status:ARENA_RULES.verifiedAgainstLiveGame?'verified':'assumption-not-validated'},
        reference:{level:99,xLevel:100,stars:0,accountAwakening:0,transcendences:9,gear:'theoretical',hpMultiplier:ARENA_RULES.hpMultiplier,observedOpponentEquipment:'unknown'},
        interval:'Wilson 95%, conditional on the simulated opponents and policies'
      }}:{}),
      ...(globalPve?{globalRoster:{approximate:true,cardCount:cards.length,cardsCovered:covered?.size??0,uncoveredCount:Math.max(0,cards.length-(covered?.size??0)),candidateCount:sampled?.length??0,perCard:opt.trials===64?8:opt.trials===256?16:12}}:{}),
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

