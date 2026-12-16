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
export function* choices(G,t,stock,valid,eq={}){
 const equipped=new Set(Object.values(eq).flat().map(String));
 for(const [i,c] of t.entries())for(let slot=0;slot<c.slots&&slot<=c.g.length;slot++){
  for(const def of G.GEAR.filter(m=>m.on))for(const r of [1,2,3]){
   const owned=stock.filter(m=>m.id===def.id&&m.r===r).sort((a,b)=>b.lv-a.lv);
   for(let lv=0;lv<=G.gearLvMax(r);lv++){
    const used=new Set(t.flatMap((card,k)=>card.g.filter((_,j)=>k!==i||j!==slot).map(m=>m.stockId??m.uid)).filter(x=>x!=null).map(String));
    const eligible=owned.filter(m=>m.lv<=lv&&!used.has(String(m.uid)));
    const source=eligible.find(m=>String(m.uid)===String(c.g[slot]?.uid))||eligible.find(m=>!equipped.has(String(m.uid)))||eligible[0];
    // Never propose crafting a lower-level copy while an unused copy already exists.
    if(!source&&owned.some(m=>!used.has(String(m.uid))))continue;
    const before=c.g[slot];
    if(before?.id===def.id&&before.r===r&&before.lv===lv)continue;
    const item={id:def.id,r,lv,name:def.name,grade:G.GEAR_RAR_NAME[r],uid:source?.uid};
    const a={i,slot,item,from:source?.lv??null,...price(G,r,source?.lv??null,lv)};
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
  const owner=Object.entries(balance?.eq||{}).find(([,arr])=>a.item.uid&&arr.includes(a.item.uid))?.[0];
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
