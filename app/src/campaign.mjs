import {train,move,labels} from './tactics.mjs';
import {mutations} from './rescue.mjs';
import {legalTeams,probes,sweep} from './sweep.mjs';
import {createHash} from 'node:crypto';
export function profile(s){
 if(!s?.owned)return null;
 return createHash('sha256').update(JSON.stringify([s.owned,s.lv,s.stars,s.lk,s.rb?.n,s.eveil,s.gear,s.lrx,s.cardAwakenings,s.puissance,s.pve?.stars])).digest('hex');
}
export function optimizationProfile(s){
 if(!s?.owned)return null;
 return createHash('sha256').update(JSON.stringify([s.owned,s.lv,s.stars,s.lk,s.rb?.n,s.eveil,s.gear,s.lrx,s.cardAwakenings,s.puissance])).digest('hex');
}
// The personal PvP report depends on which equipped items are protected by other teams.
export function arenaContext(s){
 const ids=x=>Array.isArray(x)?x.map(Number).filter(n=>Number.isSafeInteger(n)&&n>0):null;
 return createHash('sha256').update(JSON.stringify([ids(s?.team),ids(s?.pve?.team),ids(s?.tower?.team),ids(s?.raid?.team)])).digest('hex');
}
export function completion(map,stars={}){
 const suffix=['@n','@hn','@xn','','@h','@x'];
 const keys=['normal','difficile','extreme','campNormal','campDifficile','campExtreme'];
 const valides=Object.fromEntries(keys.map(k=>[k,0]));
 let total=0,done=0;
 for(const w of map)for(const [id,,,,mask] of w.f)for(let k=0;k<6;k++){
  if(!(mask&(1<<k)))continue;
  total++;
  if(stars?.[id+suffix[k]]>=3){valides[keys[k]]++;done++}
 }
 return {valides,total,done};
}
export async function optimizeEquipment(team,options,{slots,valid,evaluate,compare}){
 let current=team.map(c=>({...c,g:[...(c.g||[])]})),tested=0;
 const gearCount=t=>t.reduce((n,c)=>n+(c.g||[]).length,0);
 const signature=t=>JSON.stringify(t.map(c=>[c.id,(c.g||[]).map(m=>[m.id,m.r,m.lv,m.stockId??m.uid??null])]));
 for(let k=0;k<current.length;k++){
  const maximum=Math.max(0,Number(slots(current[k]))||0);
  for(let slot=0;slot<maximum;slot++){
   const existing=current[k].g||[];
   if(slot>existing.length)break;
   const candidates=[current],seen=new Set([signature(current)]),equivalent=new Set();
   // Only collapse copies after finding a legal UID for this position.
   for(const item of options){
    const effect=JSON.stringify([item.id,item.r,item.lv]);
    if(equivalent.has(effect))continue;
    const gear=[...existing];
    if(slot===gear.length)gear.push(item);else gear[slot]=item;
    const next=current.map((c,i)=>i===k?{...c,g:gear}:{...c,g:[...(c.g||[])]});
    if(!valid(next))continue;
    equivalent.add(effect);
    const key=signature(next);
    if(seen.has(key))continue;
    seen.add(key);candidates.push(next);
   }
   if(candidates.length===1){if(slot===existing.length)break;continue;}
   const ranked=await evaluate(candidates,k,slot);
   tested+=candidates.length-1;
   const best=[...(ranked||[])].sort((a,b)=>compare(a,b)||gearCount(b.t)-gearCount(a.t))[0];
   if(best?.t)current=best.t.map(c=>({...c,g:[...(c.g||[])]}));
   if((current[k].g||[]).length<=slot)break;
  }
 }
 return {team:current,tested};
}
export function rejection(G,t,cap){
 const ids=t.map(x=>x.id),items=[],eq={},used=new Set();
 for(const c of t)for(const [i,m] of (c.g||[]).entries()){
   const physical=m.stockId??m.uid;
   if(physical!=null){const key=String(physical);if(used.has(key))return "used";used.add(key)}
   const uid=items.length+1;
   items.push({...m,uid});
   if(G.gearPlace(items,eq,c.id,i,uid,G.gearSlots(!!c.awakened)))return "placement";
 }
 if(G.gearTeamClash({items,eq},ids))return 'clash';
 return G.teamPowerSum(ids)+G.gearPower({items,eq},ids)<=cap?null:'power';
}
export function allowed(G,t,cap){return rejection(G,t,cap)===null}

export function vacancy(G,team,card,options,cap,kind,synced){
 if(kind==='off')return 'Optimisation des modules désactivée';
 if(kind!=='farm'&&!synced)return 'Inventaire absent de la synchronisation';
 if(!options.length)return kind==='equipped'?'Aucun module équipé sur cette carte':kind==='farm'?'Catalogue vide':'Stock vide';
 const reasons=new Set();
 for(const m of options){
  const next=team.map(c=>c===card?{...c,g:[...(c.g||[]),m]}:c);
  const reason=rejection(G,next,cap);
  if(!reason)return 'Ajout légal possible, non retenu par la recherche limitée';
  reasons.add(reason);
 }
 const labels={used:'exemplaire déjà utilisé',placement:'placement refusé par le jeu',clash:'conflit dans le trio',power:'plafond de puissance dépassé'};
 return 'Ajouts refusés · '+[...reasons].map(r=>labels[r]).join(' · ');
}

// Swap two occupied positions or transfer one item to a vacant position.
// A one-slot edit cannot do this when only one physical copy exists.
export function transfers(team,slots,valid){
 const out=[];
 for(const [i,c] of team.entries())for(const [a,item] of c.g.entries()){
  for(const [j,d] of team.entries()){
   if(i===j)continue;
   for(let b=0;b<slots(d)&&b<=d.g.length;b++){
    if(b<d.g.length&&j<i)continue;
    const t=team.map(x=>({...x,g:[...x.g]}));
    if(b===d.g.length)t[i].g.splice(a,1);
    else t[i].g[a]=d.g[b];
    t[j].g[b]=item;
    if(valid(t))out.push(t);
   }
  }
 }
 return out;
}

export function equippedVariants(G,t,linked,cap){
 const dressed=G.v2Dress?G.v2Dress(t.map(({g,...c})=>c)):t;
 const fixed=dressed.map(c=>({...c,g:c.g||[]}));
 if(!allowed(G,fixed,cap))return [];
 return [fixed,fixed.map((c,i)=>({...c,lk:linked[i].lk}))];
}
// Canonical order, then stratification by boss and position in the story.
export function sampleWorld(list, meta, limit) {
 const base=[...list].sort((a,b)=>meta(a).index-meta(b).index);
 if(base.length<=limit)return base;
 const bosses=base.filter(id=>meta(id).boss),regular=base.filter(id=>!meta(id).boss);
 const nb=Math.min(bosses.length,Math.max(limit-regular.length,Math.ceil(limit/3)));
 const pick=(a,n)=>Array.from({length:n},(_,i)=>a[Math.floor((i+.5)*a.length/n)]);
 return [...pick(bosses,nb),...pick(regular,limit-nb)];
}
export function summarize(rows,n){
 const s={total:rows.length,safe:0,points:0,wins:0,ko:0,late:0,cycles:0,attempts:rows.length*n};
 for(const r of rows){
   s.safe+=Number(r.points*10>=9*n);
   for(const k of ['points','wins','ko','late','cycles'])s[k]+=r[k];
 }
 return {...s,losses:s.attempts-s.wins};
}
export const coverageOrder=(a,b)=>b.safe-a.safe||order(a,b)||countGear(b)-countGear(a);
const countGear=row=>(row.t||row.cards||[]).reduce((n,c)=>n+(c.g||c.gear||[]).length,0);
const order=(a,b)=>b.points-a.points||b.safe-a.safe||b.wins-a.wins||a.cycles-b.cycles;
const keyOf=t=>JSON.stringify(t);
export function lineupKey(team,baseCardId=id=>id){
 return team.map(c=>String(baseCardId(c.id)??c.id)).sort().join(',');
}
export function distinctRank(rows,limit,identify=id=>id){
 const seen=new Set(),out=[];
 for(const row of [...rows].sort(coverageOrder)){
  const key=lineupKey(row.t,identify);
  if(seen.has(key))continue;
  seen.add(key);out.push(row);if(out.length>=limit)break;
 }
 return out;
}
export function validationSummary(rows,n,meta){
 const groups=new Map();
 for(const row of rows){
  const k=meta(row.f).k;
  if(!groups.has(k))groups.set(k,[]);
  groups.get(k).push({...row,boss:meta(row.f).boss});
 }
 return {...splitStats(rows.map(row=>({...row,boss:meta(row.f).boss})),n),
  byDifficulty:[...groups].sort(([a],[b])=>a-b).map(([k,l])=>({k,...splitStats(l,n)}))};
}
export function spread(rows,limit){
 const seen=new Set(),first=[],rest=[];
 for(const r of rows){
   const ids=r.t.map(c=>c.id).sort().join();
   (seen.has(ids)?rest:first).push(r);seen.add(ids);
 }
 return [...first.slice(0,Math.ceil(limit/2)),...[...first.slice(Math.ceil(limit/2)),...rest].sort(order)].slice(0,limit);
}
export async function finishCampaign({priorStudies=[],priorTeams=[],G,SAVE,carte,idsAll=Object.keys(SAVE.owned||{}).filter(id=>SAVE.owned[id]>0).map(Number),legal,cap,pool,WA,paquets,mondeDe,MONDES,out,J,h53,sigG,version,log,check,request,trios,rosterMode='owned'}){
 const started=Date.now(),kind=request?.kind||'off',n=[64,128,256].includes(request?.trials)?request.trials:64;
 const presets={wide:[6,10,3],quick:[4,6,2],deep:[9,12,4],night:[16,24,8],custom:[12,16,6]};
 const mode=Object.hasOwn(presets,request?.mode)?request.mode:'deep';
 const [width,depth,repeats]=presets[mode];
 const state=G.gearState(structuredClone(SAVE)),stock=state.items;
 const catalog=G.GEAR.filter(m=>m.on).flatMap(m=>[1,2,3].map(r=>({id:m.id,r,lv:G.gearLvMax(r)})));
 const options=kind==='stock'?stock:kind==='farm'?catalog:[];
 const worlds=[],fingerprint=profile(SAVE),eligibleIds=new Set(idsAll),rosterKey=h53(JSON.stringify([rosterMode,idsAll]));
 const manifest={algorithm:'6.13.0-global-graph-1',rosterMode,rosterKey,pool:out.trios,eligible:out.eligibleCount,version,ai:h53(JSON.stringify(WA)),sigG,fingerprint,gear:h53(JSON.stringify([SAVE.gear,G.GEAR])),kind,n,mode,cap,levels:out.niveaux,rarities:out.raretes,validationSeed:51000,specialistsMinutes:request?.specialistsMinutes??60};
 const base=JSON.stringify(['auto-6.10.7',sigG,version,kind,cap,manifest.gear,rosterKey]);
 const index=new Map(),groups=new Map();
 for(const w of G.ALL_WORLDS)w.fights.forEach((f,i)=>index.set(f.id,{index:i,boss:!!f.boss,title:f.t||f.id}));
 const meta=f=>index.get(f.split('@')[0])||{index:0,boss:!!G.findFight(f)?.boss,title:f};
 let tests=0,reused=0,specialistElapsed=0,moduleCandidatesTested=0,moduleTeamsTuned=0;
 const specialistBudget=Math.max(0,Math.min(1440,Number(request?.specialistsMinutes??60)||0))*60000;
 async function judge(variants,fights,count,seed,policy='auto'){
   if(!variants.length||!fights.length)return [];
   const scores=variants.map(()=>[]),jobs=[],pending=[];
   async function flush(){
     if(!jobs.length)return;
     const rows=await pool.runAll(jobs,WA,{},count>=64?1:6);
     rows.forEach((v,k)=>{const {i,key,f}=pending[k];scores[i].push({f,...v});J.set(key,JSON.stringify(v));tests+=count});
     jobs.length=pending.length=0;J.flush();await check();
   }
   for(const [i,t] of variants.entries()){
     const id=h53(base+keyOf(t)+(policy==='auto'?'':JSON.stringify(['smart-697',WA])));
     for(const f of fights){
       const key=h53([id,f,count,seed].join('|')),hit=J.get(key);
       if(hit!=null){
         let parsed;try{parsed=JSON.parse(hit)}catch{ /* Incomplete journal entry */ }
         if(parsed&&Number.isInteger(parsed.points)&&Number.isInteger(parsed.wins)){
          scores[i].push({f,...parsed});reused+=count;continue
         }
       }
       pending.push({i,key,f});jobs.push({type:'v2auto',team:t,f,count,seed,policy});
       if(jobs.length===192)await flush();
     }
   }
   await flush();
   return scores.map((rows,i)=>({t:variants[i],rows:rows.sort((a,b)=>a.f.localeCompare(b.f)),...summarize(rows,count)})).sort(order);
 }
 function describe(t){
  const dressed=G.v2Dress?G.v2Dress(t):t;
  const kept=G.linkPlan(dressed.map(c=>c.id),Object.fromEntries(dressed.map(c=>[c.id,c.lk]))).kept;
  return dressed.map(c=>{
    const x=G.CHAR_BY_ID[c.id],lk=(kept[c.id]||[]).map(G.linkKey),prev=SAVE.lk?.[c.id]||[];
    const slots=G.gearSlots(!!c.awakened),gear=(c.g||[]);
    let gearNote=null;
    if(gear.length<slots){
     const available=kind==='equipped'?(state.eq[c.id]||[]).map(uid=>stock.find(x=>String(x.uid)===String(uid))).filter(Boolean):options;
     gearNote=vacancy(G,dressed,c,available,cap,kind,Array.isArray(SAVE.gear?.items));
    }
    return {id:c.id,base:G.baseCardId?.(c.id)??c.id,name:x.n,img:x.img,rarity:(SAVE.owned?.[c.id]>0?G.cardRarityForOwner(x,SAVE)?.name:null)||x.appearanceRarity||(x.r==='M'&&x.awakenX?'LR-X':x.r==='M'?'LR':x.r==='L'?'UR':x.r==='E'?'SSR':x.r),lv:c.lv,stars:c.stars,awakened:!!c.awakened,slots,gearNote,lk,
     activate:lk.filter(l=>!prev.includes(l)),remove:prev.filter(l=>!lk.includes(l)),
     excluded:kind==='equipped'?(state.eq[c.id]||[]).map(uid=>stock.find(x=>String(x.uid)===String(uid))).filter(m=>m&&!gear.some(x=>String(x.uid)===String(m.uid))).map(m=>G.GEAR_BY_ID[m.id]?.name||m.id):[],
     gear:gear.map(g=>{
      const def=G.GEAR.find(m=>m.id===g.id);let shards=0,frags=0;
      for(let lv=0;lv<g.lv;lv++){shards+=G.gearUpCost({r:g.r,lv});frags+=G.gearUpFrags({r:g.r,lv})}
      return {id:g.id,uid:g.stockId??g.uid,name:def?.name||g.id,r:g.r,grade:G.GEAR_RAR_NAME[g.r],lv:g.lv,desc:def?.desc?.[g.r-1],shards,frags};
     })};
  });
}
function* linkVariants(t){
    const plan=G.linkPlan(t.map(c=>c.id),{});
    for(const stat of ['atk','spd','def','hp','crit']){
      const alt=t.map(c=>({...c,lk:plan.active.filter(l=>l.ids.includes(G.baseCardId(c.id))).sort((a,b)=>Number(b.stat===stat)-Number(a.stat===stat)).slice(0,G.LINK_CAP||6).map(G.linkKey)}));
      yield alt;
    }
}
function variants(ids,offset){
   if(ids?.length!==3||!ids.every(id=>eligibleIds.has(id)))return [];
   const t=ids.map(id=>({...carte(id),g:[]}));
   if(!allowed(G,t,cap))return [];
   const out=[t],plan=G.linkPlan(ids,{}).kept;
   const linked=t.map(c=>({...c,lk:(plan[c.id]||[]).map(G.linkKey)}));
   if(kind==='equipped')return equippedVariants(G,t,linked,cap);
   out.push(linked);
   if(G.v2Dress&&kind!=='off'){
    const dressed=G.v2Dress(ids.map(id=>carte(id))).map(c=>({...c,g:c.g||[]}));
    if(allowed(G,dressed,cap))out.push(dressed);
   }
   for(let j=0;j<Math.min(options.length,mode==='quick'?1:3);j++){
     let trial=linked;
     for(let k=0;k<3;k++)for(let slot=0;slot<G.gearSlots(!!trial[k].awakened);slot++){
       if(trial[k].g.length!==slot)break;
       for(let pick=0;pick<Math.min(options.length,12);pick++){
         const m=options[(offset+j*3+k+slot*7+pick)%options.length];
         const next=trial.map((c,i)=>i===k?{...c,g:[...c.g,m]}:c);
         if(allowed(G,next,cap)){trial=next;break}
       }
     }
     out.push(trial);
   }
   return out;
 }
 const uniq=arr=>[...new Map(arr.map(t=>{
   const dressed=G.v2Dress?G.v2Dress(t):t;
   return [JSON.stringify(dressed.map(c=>[c.id,c.lk||[],(c.g||[]).map(g=>[g.id,g.r,g.lv])])),dressed];
 })).values()];
 const owned=new Set(idsAll);
 const leaders=request?.nativeSelection?priorTeams.filter(t=>Array.isArray(t)&&t.length===3&&new Set(t).size===3&&t.every(id=>owned.has(id))).map(t=>[...t].sort((a,b)=>a-b)):Object.values(out.meilleurs||{}).flatMap(rows=>rows.slice(0,depth).map(r=>r.ids));
 const count=Math.min(trios.length,depth*2);
 for(let i=0;i<count;i++)leaders.push(trios[Math.floor((i+.5)*trios.length/count)]);
 const byWorld=new Map(MONDES.map(w=>[w.id,paquets.map(()=>[])]));
 paquets.forEach((ps,k)=>ps.forEach(p=>p.f.forEach(f=>byWorld.get(mondeDe.get(f))?.[k].push(f))));
 for(const row of out.etages?.combats||[]){
  const w=mondeDe.get(row[0]);if(row[2]<0)continue;
  if(!groups.has(w))groups.set(w,new Map());const group=groups.get(w);
  group.set(row[2],(group.get(row[2])||0)+1);
 }
 let scan=null;
 if(mode==='wide'||request?.nativeSelection){
  const fights=probes(paquets.map(ps=>ps.flatMap(p=>p.f)),meta);
  const scope=h53(JSON.stringify([base,fights,idsAll.map(id=>carte(id))]));
  const exhaustive=!request?.selectionLimited&&(mode==='wide'||(rosterMode==='owned'&&request?.nativeSelection&&out.eligibleCount===trios.length&&typeof legal==='function'));
  const teams=exhaustive?legalTeams(idsAll,legal):(function*(){for(let i=0;i<trios.length;i++)yield trios[i]})();
  scan=await sweep({teams,fights,carte,pool,WA,log,total:exhaustive?out.eligibleCount:trios.length,J,key:x=>h53('scan1'+scope+x),check});
  scan={...scan,exhaustive,total:exhaustive?out.eligibleCount:trios.length,shortlist:trios.length};
  manifest.search={exhaustive:scan.exhaustive,tested:scan.tested,total:scan.total,shortlist:scan.shortlist,probeFights:scan.fights.length};
  manifest.linkCount=out.rosterCoverage?.links??null;
  manifest.seriesGroups=out.rosterCoverage?.seriesGroups??null;
  tests+=scan.tests;reused+=scan.reused;
  leaders.push(...scan.leaders);
 }
 const general=uniq([...new Map(leaders.map(t=>[t.join(),t])).values()].flatMap(variants));
 if(request?.nativeSelection&&!general.length)throw Error('Aucun trio admissible après vérification des modules.');
 if(request?.nativeSelection)manifest.algorithm='6.13.0-global-graph-1';
 manifest.selection=h53(JSON.stringify(leaders));
 manifest.fights=h53(JSON.stringify([...byWorld]));
 const sampleAll=[...byWorld.values()].flatMap(ls=>ls.flatMap(l=>sampleWorld(l,meta,2)));
 const global=await judge(general,sampleAll,1,11000);
 const secondSample=[...byWorld.values()].flatMap(ls=>ls.flatMap(l=>sampleWorld(l,meta,mode==='quick'?3:5)));
 const globalFinal=await judge(spread(global,depth).map(r=>r.t),secondSample,4*repeats,16000);
 const ranking=r=>({cards:describe(r.t),...summarize(r.rows,r.attempts/r.total)});
 const totalFights=[...byWorld.values()].flat(2).length;
 let completed=0;
 const worldWinners=[],fightDifficulty=new Map();
 for(const lists of byWorld.values())lists.forEach((list,k)=>list.forEach(f=>fightDifficulty.set(f,k)));
 const fullMeta=f=>({...meta(f),k:fightDifficulty.get(f)});
 log('Validation auto 0/'+totalFights);
 for(const w of MONDES){
  const lists=byWorld.get(w.id),fights=lists.flat();if(!fights.length)continue;
  log('Sélection auto · '+w.nom+' · '+fights.length+' combats');
  const local=[...(groups.get(w.id)||[])].sort((a,b)=>b[1]-a[1]).slice(0,depth).map(([i])=>out.etages.trios[i]);
  const localSet=new Set(fights);
  const localLeads=global.map(r=>({t:r.t,...summarize(r.rows.filter(x=>localSet.has(x.f)),1)})).sort(order);
  const candidates=uniq([...globalFinal.map(r=>r.t),...spread(localLeads,depth).map(r=>r.t),...local.flatMap(variants),...general.slice(0,depth)]);
  if(!candidates.length)continue;
  const sample=lists.flatMap(l=>sampleWorld(l,meta,width));
  const initial=await judge(candidates,sample,repeats,23000);
  const shortlist=spread(initial,depth).map(r=>r.t);
  const expanded=[...shortlist];
  const tune=shortlist.slice(0,mode==='quick'?2:4);
  for(const t of tune){
    expanded.push(...linkVariants(t));
    // Preserve the original single-slot search in addition to the sequential search.
    for(let k=0;k<3;k++)for(let slot=0;slot<G.gearSlots(!!t[k].awakened)&&slot<=t[k].g.length;slot++){
     const seen=new Set();
     for(const m of options){
      const id=[m.id,m.r,m.lv].join();
      if(seen.has(id))continue;
      const next=t.map(c=>({...c,g:[...c.g]}));next[k].g[slot]=m;
      if(allowed(G,next,cap)){seen.add(id);expanded.push(next)}
     }
    }
  }
  if(options.length){
   for(const t of tune){
    const tuned=await optimizeEquipment(t,options,{
     slots:c=>G.gearSlots(!!c.awakened),
     valid:c=>allowed(G,c,cap),
     evaluate:variants=>judge(uniq(variants),sample,repeats,23000),
     compare:order
    });
    expanded.push(tuned.team);
    moduleCandidatesTested+=tuned.tested;moduleTeamsTuned++;
   }
  }
  const screen=await judge(uniq(expanded),sample,repeats,23000);
  let finalists=spread(screen,depth).map(r=>r.t);
  // A second pass combines changes on different cards instead of testing isolated swaps only.
  if(options.length){
   const combos=[];
   for(const baseTeam of finalists.slice(0,mode==='quick'?2:4)){
    const peers=screen.filter(r=>r.t.every((c,i)=>c.id===baseTeam[i].id));
    for(let i=0;i<3;i++){
     const seen=new Set();
     for(const {t} of peers){
      const sig=keyOf(t[i]);if(seen.has(sig))continue;seen.add(sig);
      const next=baseTeam.map((c,k)=>k===i?t[i]:c);
      const uids=next.flatMap(c=>c.g.map(m=>m.uid)).filter(x=>x!=null);
      if(new Set(uids).size===uids.length&&allowed(G,next,cap))combos.push(next);
      if(seen.size>=6)break;
     }
    }
   }
   finalists=spread(await judge(uniq([...finalists,...combos]),sample,repeats,23000),depth).map(r=>r.t);
  }
  for(const l of lists){
   if(!l.length)continue;
   const set=new Set(l);
   const leader=screen.map(r=>({t:r.t,...summarize(r.rows.filter(row=>set.has(row.f)),repeats)})).sort(order)[0];
   finalists.push(leader.t);
  }
  const refined=await judge(uniq(finalists),lists.flatMap(l=>sampleWorld(l,meta,width*2)),repeats*3,31000);
  const close=refined.filter(r=>r.points>=refined[0].points-.04*r.attempts).slice(0,3);
  const runoff=close.length>1?await judge(close.map(r=>r.t),lists.flatMap(l=>sampleWorld(l,meta,width*3)),repeats*4,41000):close;
  let proposed=runoff[0].t;
  const byDifficulty=[],details=[];
  // Preserve the original shortlist. Test cross-card swaps and link priorities
  // separately so noisy two-draw scores cannot displace the reference.
  if(options.length){
   // Shortlisting may promote an isolated edit that never received a full pass.
   // Keep its existing modules and try to fill only the remaining positions.
   let completedTeam=proposed;
   if(proposed.some(c=>c.g.length<G.gearSlots(!!c.awakened))){
    const fill=await optimizeEquipment(proposed,options,{
     slots:c=>G.gearSlots(!!c.awakened),
     valid:team=>team.every((c,i)=>proposed[i].g.every((m,j)=>m===c.g[j]))&&allowed(G,team,cap),
     evaluate:variants=>judge(uniq(variants),sample,repeats,23000),
     compare:order
    });
    moduleCandidatesTested+=fill.tested;
    moduleTeamsTuned++;
    completedTeam=fill.team;
   }
   const alternatives=uniq([proposed,completedTeam,...transfers(proposed,c=>G.gearSlots(!!c.awakened),c=>allowed(G,c,cap)),...linkVariants(proposed)]);
   if(alternatives.length>1){
    const screened=await judge(alternatives,sample,repeats,23000);
    moduleCandidatesTested+=alternatives.length-1;
    const challenger=screened.sort((a,b)=>order(a,b)||countGear(b)-countGear(a))[0];
    const reference=screened.find(r=>keyOf(r.t)===keyOf(proposed));
    if(reference&&challenger!==reference){
     const paired=await judge([proposed,challenger.t],sample,Math.min(n,32),46000);
     const control=paired.find(r=>r.t===proposed);
     const candidate=paired.find(r=>r.t===challenger.t);
     const improves=candidate.points>control.points;
     const fills=order(candidate,control)===0&&countGear(candidate)>countGear(control);
     if((improves||fills)&&candidate.safe>=control.safe&&candidate.wins>=control.wins)proposed=candidate.t;
    }
   }
  }
  // Distinct lineups, not several variants of the same three cards.
  const teamKey=t=>lineupKey(t,id=>G.baseCardId?.(id)??id);
  const recommendations=[proposed],seenTeams=new Set([teamKey(proposed)]);
  for(const candidate of [...runoff,...refined,...screen]){
    const key=teamKey(candidate.t);
    if(seenTeams.has(key))continue;
    seenTeams.add(key);recommendations.push(candidate.t);
    if(recommendations.length===3)break;
  }
  const validated=await judge(recommendations,fights,n,51000);
  const best=validated.sort(coverageOrder)[0].t;
  worldWinners.push({id:w.id,name:w.nom,team:best,fights:lists.flatMap(l=>sampleWorld(l,meta,3))});
  for(const [k,l] of lists.entries()){
    if(!l.length)continue;
    const set=new Set(l);
    const specialists=refined.map(r=>({t:r.t,...summarize(r.rows.filter(row=>set.has(row.f)),repeats*3)})).sort(order);
    const result={rows:validated.find(x=>x.t===best).rows.filter(row=>set.has(row.f))};
    const trouble=result.rows.filter(x=>x.points*10<9*n).map(x=>x.f);
    const alts=await judge(specialists.filter(x=>x.t!==best).slice(0,mode==='quick'?2:6).map(x=>x.t),trouble,repeats*4,61000);
    const choices=new Map();
    for(const a of alts)for(const r of a.rows)if(!choices.has(r.f)||choices.get(r.f).points<r.points)choices.set(r.f,{t:a.t,points:r.points});
    const lookup=new Map();
    const [reference]=alts.length?await judge([best],trouble,n,71000):[];
    const controls=new Map(reference?.rows.map(r=>[r.f,r.points]));
    for(const alt of alts){
     const selected=trouble.filter(f=>choices.get(f)?.t===alt.t);
     const [valid]=await judge([alt.t],selected,n,71000);
     for(const row of valid?.rows||[]){
      const control=controls.get(row.f);
      const strong=interval(row.points,n)[0]>interval(control,n)[1];
      lookup.set(row.f,{...row,control,choice:alts.indexOf(alt),strong,rescue:strong&&row.points*10>=9*n&&control*10<9*n});
     }
    }
    if(mode!=='quick'&&idsAll?.length&&specialistElapsed<specialistBudget){
     const unresolved=trouble.filter(f=>(lookup.get(f)?.points??0)*10<9*n&&(controls.get(f)??0)*10<9*n);
     const priority=[...new Set([...globalFinal.flatMap(r=>r.t.map(c=>c.id)),...local.flat(),...idsAll])];
     const batches=new Map();
     for(const f of unresolved){
       const a=lookup.get(f),source=a&&a.points>a.control?alts[a.choice].t:best;
       if(!batches.has(source))batches.set(source,[]);
       batches.get(source).push(f);
     }
     for(const [source,failed] of batches){
      if(specialistElapsed>=specialistBudget)break;
      const specialistStart=Date.now();
      const pool=mutations(G,source,priority,carte,t=>allowed(G,t,cap),mode==='night'?60:30,kind==='equipped'&&G.v2Dress?t=>G.v2Dress(t.map(({g,...c})=>c)).map(c=>({...c,g:c.g||[]})):undefined);
      const screen=await judge(pool,failed,4,81000);
      const candidates=new Map(failed.map(f=>[f,[]]));
      for(const row of screen)for(const r of row.rows)candidates.get(r.f).push({t:row.t,points:r.points});
      const grouped=new Map();
      for(const [f,arr] of candidates)for(const x of arr.sort((a,b)=>b.points-a.points).slice(0,5)){
       if(!grouped.has(x.t))grouped.set(x.t,[]);
       grouped.get(x.t).push(f);
      }
      const picks=new Map();
      for(const [t,keys] of grouped){
       const [tested]=await judge([t],keys,16,82000);
       for(const r of tested.rows)if((picks.get(r.f)?.points??-1)<r.points)picks.set(r.f,{t,points:r.points});
      }
      for(const t of new Set([...picks.values()].map(x=>x.t))){
       const keys=failed.filter(f=>picks.get(f)?.t===t);
       const [trial,control]=await judge([t,source],keys,n,91000).then(rs=>[rs.find(x=>x.t===t),rs.find(x=>x.t===source)]);
       const before=new Map(control.rows.map(r=>[r.f,r.points]));
       const passed=trial.rows.filter(r=>r.points*10>=9*n&&interval(r.points,n)[0]>interval(before.get(r.f),n)[1]).map(r=>r.f);
       if(!passed.length)continue;
       const comparison=await judge([t,best],passed,n,101000);
       const initial=new Map(comparison.find(x=>x.t===best).rows.map(r=>[r.f,r.points]));
       let choice=-1;
       for(const r of comparison.find(x=>x.t===t).rows){
        const ref=initial.get(r.f);
        if(r.points*10<9*n||ref*10>=9*n||interval(r.points,n)[0]<=interval(ref,n)[1])continue;
        if(choice<0)choice=alts.push({t})-1;
        lookup.set(r.f,{...r,control:ref,choice,strong:true,rescue:true});
       }
      }
      specialistElapsed+=Date.now()-specialistStart;
     }
    }
    completed+=l.length;
    log('Validation auto '+completed+'/'+totalFights+' · '+w.nom+' · '+Math.round((Date.now()-started)/1000*(totalFights-completed)/completed)+' s restantes');
    byDifficulty.push({k,...splitStats(result.rows.map(row=>({...row,...meta(row.f),alternative:lookup.get(row.f)})),n),specialist:{...specialists[0],t:undefined,cards:describe(specialists[0].t)},alternatives:alts.map(a=>describe(a.t))});
    for(const row of result.rows)details.push({...row,interval:interval(row.points,n),k,...meta(row.f),alternative:lookup.get(row.f)});
  }
  const upgrades=[];
  if(kind==='stock'||kind==='farm'){
   const proposals=[],baseFights=lists.flatMap(l=>sampleWorld(l,meta,width*2));
   for(const [i,c] of best.entries())for(const [slot,m] of c.g.entries()){
    const current=stock.filter(x=>x.id===m.id&&x.r===m.r).sort((a,b)=>b.lv-a.lv)[0];
    const start=kind==='stock'?m.lv:current?.lv??0;
    const goal=kind==='stock'?Math.min(start+1,G.gearLvMax(m.r)):m.lv;
    if(start>=goal)continue;
    const setLevel=lv=>best.map((x,k)=>k===i?{...x,g:x.g.map((y,j)=>j===slot?{...y,lv}:y)}:x);
    const before=setLevel(start),after=setLevel(goal);
    if(!allowed(G,after,cap)||!allowed(G,before,cap))continue;
    let shards=0,frags=0;
    for(let lv=start;lv<goal;lv++){shards+=G.gearUpCost({r:m.r,lv});frags+=G.gearUpFrags({r:m.r,lv})}
    proposals.push({before,after,card:G.CHAR_BY_ID[c.id].n,name:G.GEAR_BY_ID[m.id]?.name||m.id,r:m.r,start,goal,shards,frags,owned:!!current,
     affordable:SAVE.gear?.shards!=null&&SAVE.gear?.frags!=null?shards<=state.shards&&frags<=state.frags:null});
   }
   const compare=await judge(uniq(proposals.flatMap(x=>[x.before,x.after])),baseFights,repeats*4,81000);
   for(const {before,after,...item} of proposals){
    const find=t=>compare.find(x=>keyOf(x.t)===keyOf(t)),a=find(before),b=find(after);
    if(a&&b)upgrades.push({...item,delta:b.points-a.points,attempts:a.attempts});
   }
   upgrades.sort((a,b)=>b.delta-a.delta||a.shards-b.shards);
  }
  const validatedPodium=validated.map(v=>({cards:describe(v.t),...summarize(v.rows,n)})).sort(coverageOrder);
  const studies=[];
  for(const [k,l] of lists.entries()){
    if(!l.length)continue;
    const mode=k<3?'nightmare':'campaign';
    const weak=details.filter(x=>x.k===k&&x.points*10<9*n).map(x=>x.f);
    const focus=weak.length?weak:l;
    const stamp=h53(JSON.stringify(['practice1',base,fingerprint,best,focus,k]));
    let previous=priorStudies.find(p=>p.stamp===stamp);
    const checkpoint='study-'+stamp+'-'+((previous?.generation||0)+1)+(previous?.restored?'-from-'+previous.restored:'');
    let restored=null;
    try{restored=JSON.parse(J.get(checkpoint)||'null')}catch{/* incomplete */}
    if(request?.practice==='train'&&weak.length&&restored)previous=restored;
    else if(request?.practice==='train'&&weak.length){
     log('Tactiques · '+w.nom+' · difficulté '+k+' · '+weak.length+' combats sous le seuil');
     const {auto}=await import('./auto.mjs');
     const scenarios=focus.map(id=>G.findFight(id));
     const evaluate=(rule,seed,i,validation)=>{
       const count=validation?192:32;
       const pos=scenarios.length<=count?i%scenarios.length:Math.floor((i+(validation ? .73 : .29))*scenarios.length/count);
       return +auto(G,G.setupBattle(scenarios[pos],best,seed).st,false,null,rule==='auto'?null:(...args)=>move(...args,rule)).perfect;
     };
     const peers=worlds.flatMap(x=>x.studies||[]).concat(studies);
     const study=train({mode,team:best,previous,peers,evaluate});
     for(let state=study.next();;state=study.next()){
      if(state.done){previous=state.value;break}
      if(state.value.i===state.value.max)await check();
     }
     tests+=previous.record.total;
     J.set(checkpoint,JSON.stringify(previous));J.flush();
    }
    if(previous)studies.push({...previous,stamp,k,weak:weak.length,label:labels[previous.active]});
  }
  worlds.push({...(studies.length?{studies}:{}),upgrades,id:w.id,name:w.nom,cards:describe(best),...splitStats(details,n),byDifficulty,details,validatedPodium,podium:refined.slice(0,3).map(ranking),runoff:runoff.map(ranking)});
 }
 // Compare distinct candidates on one shared stratified panel, with separate final seeds.
 log('Classement commun · validation équipée');
 const common=[...new Set(worldWinners.flatMap(w=>w.fights))];
 const candidates=uniq([...globalFinal.map(r=>r.t),...worldWinners.map(w=>w.team)]);
 const identify=id=>G.baseCardId?.(id)??id;
 const initialGlobal=await judge(candidates,common,8,121000);
 const finalistsGlobal=distinctRank(initialGlobal,10,identify).map(r=>r.t);
 const commonFinal=distinctRank(await judge(finalistsGlobal,common,n,131000),10,identify);
 const globalValidated=commonFinal.map(r=>({cards:describe(r.t),...validationSummary(r.rows,n,fullMeta),
  worlds:worldWinners.map(w=>({id:w.id,name:w.name,...summarize(r.rows.filter(x=>mondeDe.get(x.f)===w.id),n)}))}));
 const comparisons=[];
 log('Comparaison des politiques · mêmes configurations et graines');
 for(const w of worldWinners){
  const count=Math.min(64,n);
  const [a]=await judge([w.team],w.fights,count,141000);
  const [b]=await judge([w.team],w.fights,count,141000,'smart');
  if(a&&b)comparisons.push({id:w.id,name:w.name,n:count,auto:validationSummary(a.rows,count,fullMeta),smart:validationSummary(b.rows,count,fullMeta)});
 }
 return {scan,fingerprint,kind,n,rosterMode,tests,reused,worlds,manifest,global:globalFinal.slice(0,10).map(ranking),globalValidated,globalSample:common.length,comparisons,specialistElapsed,specialistBudget,moduleCandidatesTested,moduleTeamsTuned,elapsedMs:Date.now()-started,peakKiB:process.resourceUsage().maxRSS};
}

// Wilson score interval for a fixed-size validation, per fight.
export function interval(points,n,z=1.95996398454){
 if(!(n>0)||points<0||points>n)return null;
 const p=points/n,zz=z*z,den=1+zz/n,center=(p+zz/(2*n))/den;
 const radius=z*Math.sqrt((p*(1-p)+zz/(4*n))/n)/den;
 return [Math.max(0,center-radius),Math.min(1,center+radius)];
}
export function splitStats(rows,n){
 const summary=summarize(rows,n);
 return {...summary,bosses:summarize(rows.filter(r=>r.boss),n),
  uncertain:rows.filter(r=>{const [a,b]=interval(r.points,n);return a<.9&&b>=.9}).length,
  robust:rows.filter(r=>interval(r.points,n)[0]>=.9).length,
  rescued:rows.filter(r=>r.points*10<n*9&&r.alternative?.points*10>=n*9&&(r.alternative.control==null||r.alternative.control*10<n*9)).length};
}

/** Compatibility projection, never a second ranking or a second simulation. */
export function projectCampaign(report){
 const data=report.modulesV2,n=data.n;
 const trios=[],refs=new Map(),combats=[],planCounts=new Map(),infos={};
 const ref=cards=>{
  if(!Array.isArray(cards)||cards.length!==3)return -1;
  const ids=cards.map(c=>c.id),key=ids.join(',');
  if(!refs.has(key)){refs.set(key,trios.length);trios.push(ids)}
  return refs.get(key);
 };
 const pct=points=>Math.floor(100*points/n);
 for(const world of data.worlds){
  const main=ref(world.cards);
  for(const row of world.details){
   if(main<0)continue;
   const a=row.alternative,alt=a?.rescue&&a.strong&&a.points*10>=9*n?ref(world.byDifficulty.find(x=>x.k===row.k)?.alternatives?.[a.choice]):-1;
   const best=alt>=0?alt:main,rate=pct(alt>=0?a.points:row.points);
   const other=new Map();
   if(row.points*10>=9*n)other.set(main,pct(row.points));
   if(alt>=0)other.set(alt,Math.max(other.get(alt)||0,rate));
   if(rate>=90)planCounts.set(best,(planCounts.get(best)||0)+1);
   const base=row.f.split('@')[0];
   infos[base]=[world.id,row.index??0,row.title||base,row.boss?1:0];
   combats.push([row.f,row.k,best,rate,best,rate,alt>=0?1:0,null,base,[...other],null,0]);
  }
 }
 const resume=(report.difficultes||[]).map((d,k)=>{
  const rows=combats.filter(r=>r[1]===k);
  return {difficulte:d,combats:rows.length,troisEtoilesSur:rows.filter(r=>r[3]>=90).length,specialistes:rows.filter(r=>r[6]).length,impossibles:rows.filter(r=>r[3]===0).length};
 });
 return {etages:{source:'kitsuv2-auto',conditionalLoadout:true,seuil:90,tirages:n,colonnes:['combat','difficulte','meilleurTrio','meilleur3e','trioDuPlan','plan3e','specialiste','script3e','combatDeBase','autres','pret','acquisJeu'],trios,combats,infos,resume,plan:[...planCounts].sort((a,b)=>b[1]-a[1]).map(([trio,combats])=>({trio,combats}))},
  meilleurs:{},collectifs:[],legacySelectionOnly:false};
}
