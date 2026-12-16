// Each option replaces a single slot. Only the combined plan is scored as a whole.
export function price(G,r,from,to){
 const craft=from===null?G.GEAR_RULES.CRAFT[r-1]:0;
 let shards=craft,frags=0;
 for(let lv=from??0;lv<to;lv++){
  shards+=G.gearUpCost({r,lv});frags+=G.gearUpFrags({r,lv});
 }
 return {shards,frags,craft};
}
export function fits(cost,balance){
 return ['shards','frags'].every(k=>!cost[k]||Number.isFinite(balance?.[k])&&balance[k]>=cost[k]);
}
export function replaceSlot(t,a){
 return t.map((c,i)=>i===a.i?{...c,g:[...c.g.slice(0,a.slot),a.item,...c.g.slice(a.slot+1)]}:c);
}
export function* choices(G,t,stock,valid,eq={},options={}){
 const equipped=new Set(Object.values(eq).flat().map(String)),owners=new Map();
 for(const [owner,uids] of Object.entries(eq||{}))for(const uid of uids||[])owners.set(String(uid),owner);
 for(const [i,c] of t.entries())for(let slot=0;slot<c.slots&&slot<=c.g.length;slot++){
  const before=c.g[slot],used=new Set(t.flatMap((card,k)=>card.g.filter((_,j)=>k!==i||j!==slot).map(m=>m.stockId??m.uid)).filter(x=>x!=null).map(String));
  for(const def of G.GEAR.filter(m=>m.on))for(const r of [1,2,3]){
   const owned=stock.filter(m=>m.id===def.id&&m.r===r).sort((a,b)=>b.lv-a.lv),max=G.gearLvMax(r);
   const levels=options.compact?[...new Set([max,...owned.flatMap(m=>[m.lv,...(m.lv<max?[m.lv+1]:[])]),...(before?.id===def.id&&before.r===r&&before.lv<max?[before.lv+1]:[])])].sort((a,b)=>a-b):Array.from({length:max+1},(_,lv)=>lv);
   for(const lv of levels){
    const eligible=owned.filter(m=>m.lv<=lv&&!used.has(String(m.uid)));
    const source=eligible.find(m=>String(m.uid)===String(before?.uid))||eligible.find(m=>!equipped.has(String(m.uid)))||eligible[0];
    // Never propose crafting a lower-level copy while an unused copy already exists.
    if(!source&&owned.some(m=>!used.has(String(m.uid))))continue;
    if(before?.id===def.id&&before.r===r&&before.lv>=lv)continue;
    const item={id:def.id,r,lv,name:def.name,grade:G.GEAR_RAR_NAME[r],uid:source?.uid};
    const a={i,slot,item,from:source?.lv??null,owner:source?.uid==null?undefined:owners.get(String(source.uid)),...price(G,r,source?.lv??null,lv)};
    if(valid(replaceSlot(t,a)))yield a;
   }
  }
 }
}
export function paired(a,b){
 if(!a.length||a.length!==b.length)throw Error('Essais incomparables');
 let sum=0,squares=0,better=0,worse=0;
 for(let i=0;i<a.length;i++){
  const d=b[i]-a[i];sum+=d;squares+=d*d;better+=+(d>0);worse+=+(d<0);
 }
 const n=a.length,delta=sum/n;
 const margin=n>1?1.96*Math.sqrt(Math.max(0,squares-sum*delta)/(n*(n-1))):Infinity;
 return {delta,n,better,worse,margin,positive:delta>margin&&better>=5};
}
export function* advise(G,team,stock,balance,valid,measure,mode,guard=null){
 const candidates=[...choices(G,team,stock,valid,balance?.eq)],tower=mode==='tower';
 const screen=tower?2:24,confirm=tower?16:128;
 const base=measure(team,screen,701);
 const rows=[];
 for(const a of candidates){
  const values=measure(replaceSlot(team,a),screen,701);
  const effect=paired(base,values);
  const owner=a.owner??Object.entries(balance?.eq||{}).find(([,arr])=>a.item.uid!=null&&arr.some(uid=>String(uid)===String(a.item.uid)))?.[0];
  rows.push({...a,owner,screen:effect.delta,affordable:fits(a,balance),room:!a.craft||stock.length<G.GEAR_RULES.BAG});
  if(rows.length%4===0)yield {step:'Sanctuaire · comparaison',i:rows.length,max:candidates.length};
 }
 const cost=a=>a.shards+a.frags;
 rows.sort((a,b)=>b.screen-a.screen||cost(a)-cost(b));
 const shortlist=new Set(rows.slice(0,8));
 for(const i of [0,1,2]){
  for(const a of rows.filter(a=>a.i===i&&a.room&&a.affordable).slice(0,4))shortlist.add(a);
  for(const a of rows.filter(a=>a.i===i&&!a.shards&&!a.frags).slice(0,2))shortlist.add(a);
 }
 const ctrl=measure(team,confirm,702);
 let k=0;
 for(const a of shortlist){
  const next=replaceSlot(team,a);
  a.effect=paired(ctrl,measure(next,confirm,702));
  if(guard&&a.effect.positive)a.protection=guard(next,[a],702);
  yield {step:'Sanctuaire · confirmation',i:++k,max:shortlist.size};
 }
 const selected=[...shortlist].filter(a=>a.effect.positive&&!a.protection?.blocked&&a.affordable&&a.room)
  .sort((a,b)=>b.effect.delta-a.effect.delta||cost(a)-cost(b));
 // Evaluate affordable combinations of up to three independently confirmed changes.
 let plans=[{team,actions:[],shards:0,frags:0,estimate:0,crafted:0}];
 for(const a of selected){
  for(const p of plans.slice()){
   if(p.actions.length>=3||p.actions.some(x=>x.i===a.i&&x.slot===a.slot||(x.item.uid!=null&&a.item.uid!=null&&String(x.item.uid)===String(a.item.uid))))continue;
   const next={team:replaceSlot(p.team,a),actions:[...p.actions,a],shards:p.shards+a.shards,frags:p.frags+a.frags,
    estimate:p.estimate+a.effect.delta,crafted:p.crafted+Number(!!a.craft)};
   if(fits(next,balance)&&stock.length+next.crafted<=G.GEAR_RULES.BAG&&valid(next.team))plans.push(next);
  }
  plans.sort((a,b)=>b.estimate-a.estimate||cost(a)-cost(b));plans.length=Math.min(96,plans.length);
 }
 const n=confirm*2,control=measure(team,n,703);
 const tested=plans.filter(p=>p.actions.length).slice(0,5);
 for(const [i,p] of tested.entries()){
  p.effect=paired(control,measure(p.team,n,703));
  if(guard&&p.effect.positive)p.protection=guard(p.team,p.actions,703);
  yield {step:'Sanctuaire · plan complet',i:i+1,max:tested.length};
 }
 const best=tested.filter(p=>p.effect.positive&&!p.protection?.blocked).sort((a,b)=>b.effect.delta-a.effect.delta||cost(a)-cost(b))[0];
 let plan=null;
 if(best){
  const effect=paired(measure(team,n,704),measure(best.team,n,704));
  const protection=guard&&effect.positive?guard(best.team,best.actions,704):null;
  if(effect.positive&&!protection?.blocked)plan={...best,effect,protection};
 }
 return {team,rows:rows.sort((a,b)=>(b.effect?.delta??-Infinity)-(a.effect?.delta??-Infinity)||b.screen-a.screen),plan,screen,confirm,mode};
}

// Plan global : une modification doit améliorer au moins un contexte sans dégrader
// significativement une autre équipe qui utilise le même équipement.
export function* adviseGlobal(G,contexts,stock,balance,eq={}){
 const known=new Set(contexts.flatMap(ctx=>ctx.team.map(c=>Number(c.id)))),owners=new Map();
 for(const [owner,uids] of Object.entries(eq||{}))for(const uid of uids||[])owners.set(String(uid),owner);
 const candidates=new Map();
 for(const ctx of contexts){
  for(const a of choices(G,ctx.team,stock,t=>ctx.check(t),eq,{compact:true})){
   const card=ctx.team[a.i],owner=a.owner??(a.item.uid==null?undefined:owners.get(String(a.item.uid)));
   const key=[card.id,a.slot,a.item.id,a.item.r,a.item.lv,a.item.uid??"craft"].join("|");
   if(!candidates.has(key)){
    const donor=owner==null?null:contexts.flatMap(x=>x.team).find(c=>Number(c.id)===Number(owner));
    candidates.set(key,{...a,cardId:Number(card.id),cardName:card.name,owner:owner==null?null:Number(owner),ownerName:donor?.name||null});
   }
  }
 }
 const list=[...candidates.values()],screen=8,confirm=32,finalCount=64;
 if(!list.length)return {rows:[],farm:[],plan:null,screen,confirm,blockedCount:0,contexts:contexts.map(c=>({mode:c.mode,label:c.label,team:c.team.map(x=>x.name)}))};
 const baseScreen=contexts.map(c=>c.measure(c.team,screen,801));
 let blockedCount=0;
 function apply(ctx,actions){
  const team=ctx.team.map(c=>({...c,g:(c.g||[]).map(m=>({...m}))}));
  for(const a of actions){
   if(a.item.uid!=null)for(const c of team)c.g=c.g.filter(m=>String(m.uid)!==String(a.item.uid));
   const i=team.findIndex(c=>Number(c.id)===a.cardId);
   if(i>=0)team[i]={...team[i],g:[...team[i].g.slice(0,a.slot),{...a.item},...team[i].g.slice(a.slot+1)]};
  }
  return team;
 }
 function evaluate(actions,n,seed,baselines){
  const effects=[];let blocked=false,positive=false;
  for(let i=0;i<contexts.length;i++){
   const ctx=contexts[i],touches=actions.some(a=>ctx.team.some(c=>Number(c.id)===a.cardId||(a.owner!=null&&Number(c.id)===a.owner)));
   if(!touches)continue;
   const team=apply(ctx,actions);
   if(!ctx.check(team)){blocked=true;effects.push({mode:ctx.mode,label:ctx.label,blocked:true,delta:-Infinity});continue}
   const e=paired(baselines[i],ctx.measure(team,n,seed)),mean=baselines[i].reduce((a,b)=>a+b,0)/baselines[i].length;
   if(e.delta < -e.margin && e.worse>e.better)blocked=true;
   if(e.positive)positive=true;
   effects.push({mode:ctx.mode,label:ctx.label,delta:e.delta,normalized:e.delta/Math.max(1,Math.abs(mean)),n:e.n,better:e.better,worse:e.worse,margin:e.margin,positive:e.positive});
  }
  const groups=new Map();
  for(const e of effects){
   if(!Number.isFinite(e.normalized))continue;
   const g=groups.get(e.mode)||{mode:e.mode,delta:0,normalized:0,n:0,contexts:[]};
   g.delta+=e.delta;g.normalized+=e.normalized;g.n++;g.contexts.push(e.label);groups.set(e.mode,g);
  }
  const modes=[...groups.values()].map(g=>({...g,delta:g.delta/g.n,normalized:g.normalized/g.n,contexts:g.contexts}));
  const score=modes.length?modes.reduce((a,b)=>a+b.normalized,0)/modes.length:0;
  return {blocked,positive,score,delta:score,modes,contexts:effects};
 }
 for(let i=0;i<list.length;i++){
  const a=list[i],owner=a.owner;
  if(owner!=null&&owner!==a.cardId&&!known.has(owner)){blockedCount++;continue}
  const e=evaluate([a],screen,801,baseScreen);
  if(e.blocked){blockedCount++;continue}
  if(!e.positive)continue;
  a.screen=e;a.score=e.score;a.affordable=fits(a,balance);
  a.room=!a.craft||stock.length<G.GEAR_RULES.BAG;
  a.missingShards=Number.isFinite(balance?.shards)?Math.max(0,a.shards-balance.shards):null;
  a.missingFrags=Number.isFinite(balance?.frags)?Math.max(0,a.frags-balance.frags):null;
  if((i+1)%8===0)yield {step:"Sanctuaire · analyse automatique",i:i+1,max:list.length};
 }
 const screened=list.filter(a=>a.screen&&!a.screen.blocked).sort((a,b)=>b.score-a.score||(a.shards+a.frags)-(b.shards+b.frags));
 const shortlist=[],perCard=new Map();
 for(const a of screened){
  if(shortlist.length>=20)break;
  const n=perCard.get(a.cardId)||0;
  if(n>=2)continue;
  shortlist.push(a);perCard.set(a.cardId,n+1);
 }
 const baseConfirm=contexts.map(c=>c.measure(c.team,confirm,802));
 for(const [i,a] of shortlist.entries()){
  const e=evaluate([a],confirm,802,baseConfirm);
  a.effect=e;a.score=e.score;a.safe=!e.blocked;a.positive=e.positive;
  if(e.blocked||!e.positive)blockedCount++;
  yield {step:"Sanctuaire · validation des améliorations",i:i+1,max:shortlist.length};
 }
 const rows=shortlist.filter(a=>a.safe&&a.positive).sort((a,b)=>b.score-a.score||(a.shards+a.frags)-(b.shards+b.frags));
 const selected=rows.filter(a=>a.affordable&&a.room);
 let plans=[{actions:[],shards:0,frags:0,crafted:0,estimate:0}];
 for(const a of selected.slice(0,8)){
  for(const p of plans.slice()){
   if(p.actions.length>=3||p.actions.some(x=>(x.cardId===a.cardId&&x.slot===a.slot)||(x.item.uid!=null&&a.item.uid!=null&&String(x.item.uid)===String(a.item.uid))))continue;
   const next={actions:[...p.actions,a],shards:p.shards+a.shards,frags:p.frags+a.frags,crafted:p.crafted+Number(!!a.craft),estimate:p.estimate+a.score};
   if(fits(next,balance)&&stock.length+next.crafted<=G.GEAR_RULES.BAG)plans.push(next);
  }
  plans.sort((a,b)=>b.estimate-a.estimate||(a.shards+a.frags)-(b.shards+b.frags));
  if(plans.length>48)plans.length=48;
 }
 const planBase=contexts.map(c=>c.measure(c.team,confirm,803)),tested=plans.filter(p=>p.actions.length).slice(0,5),validPlans=[];
 for(const [i,p] of tested.entries()){
  const e=evaluate(p.actions,confirm,803,planBase);
  p.effect=e;
  if(!e.blocked&&e.positive)validPlans.push(p);
  else blockedCount++;
  yield {step:"Sanctuaire · validation du plan global",i:i+1,max:tested.length};
 }
 validPlans.sort((a,b)=>b.effect.score-a.effect.score||(a.shards+a.frags)-(b.shards+b.frags));
 let plan=null;
 if(validPlans.length){
  const best=validPlans[0],finalBase=contexts.map(c=>c.measure(c.team,finalCount,804));
  const effect=evaluate(best.actions,finalCount,804,finalBase);
  if(!effect.blocked&&effect.positive)plan={...best,effect};
 }
 const farm=rows.filter(a=>a.room&&!a.affordable).slice(0,6);
 return {rows,farm,plan,screen,confirm,blockedCount,contexts:contexts.map(c=>({mode:c.mode,label:c.label,team:c.team.map(x=>x.name)}))};
}

export function farmDays(cost,balance,rates){
 let days=0;
 for(const k of ['shards','frags']){
  if(!cost[k])continue;
  if(!Number.isFinite(balance?.[k]))return null;
  const missing=Math.max(0,cost[k]-balance[k]);
  if(!missing)continue;
  if(!(rates?.[k]>0&&Number.isFinite(rates[k])))return null;
  days=Math.max(days,Math.ceil(missing/rates[k]));
 }
 return days;
}

// Rebuild equipment after the transfer. Shared cards keep the same loadout.
export function protect(team,secondary,actions,check,measure,mode){
 const ids=new Set([...team,...secondary].map(c=>c.id));
 if(actions.some(a=>a.owner&&!ids.has(Number(a.owner))))return {blocked:true,reason:'Trio donneur inconnu'};
 const used=new Set(team.flatMap(c=>c.g.map(m=>m.uid)).filter(x=>x!=null));
 const changed=secondary.map(c=>{
  const shared=team.find(x=>x.id===c.id);
  return {...c,g:shared?shared.g:c.g.filter(m=>!used.has(m.uid))};
 });
 if(JSON.stringify(secondary)===JSON.stringify(changed))return {blocked:false};
 if(!check(changed))return {blocked:true,reason:'Équipement incompatible'};
 const effect=measure(changed);
 return {blocked:effect.delta<0,effect,mode,reason:effect.delta<0?'Baisse sur le second trio':''};
}
