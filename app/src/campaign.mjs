import {createHash} from 'node:crypto';
export function profile(s){
 if(!s?.owned)return null;
 return createHash('sha256').update(JSON.stringify([s.owned,s.lv,s.stars,s.lk,s.rb?.n,s.eveil,s.gear,s.lrx,s.pve?.stars])).digest('hex');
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
export function allowed(G,t,cap){
 const ids=t.map(x=>x.id),items=[],eq={};
 for(const c of t)for(const [i,m] of (c.g||[]).entries()){
   const uid=items.length+1;
   items.push({...m,uid});
   if(G.gearPlace(items,eq,c.id,i,uid,G.gearSlots(!!c.awakened)))return false;
 }
 return !G.gearTeamClash({items,eq},ids)&&G.teamPowerSum(ids)+G.gearPower({items,eq},ids)<=cap;
}
export async function finishCampaign({G,SAVE,carte,cap,pool,WA,paquets,mondeDe,MONDES,out,J,h53,sigG,version,log,check,request}){
 const kind=request?.kind||'off',n=[64,128,256].includes(request?.trials)?request.trials:64;
 const stock=G.gearState(structuredClone(SAVE)).items;
 const catalog=G.GEAR.filter(m=>m.on).flatMap(m=>[1,2,3].map(r=>({id:m.id,r,lv:G.gearLvMax(r)})));
 const options=kind==='stock'?stock:kind==='farm'?catalog:[];
 const worlds=[],fingerprint=profile(SAVE);
 const base='auto63|'+sigG+'|'+version+'|'+fingerprint+'|'+kind+'|';
 let tests=0,reused=0;
 async function judge(variants,fights,count,seed){
   const scores=variants.map(()=>[]),jobs=[],pending=[];
   for(const [i,t] of variants.entries()){
     const id=h53(base+JSON.stringify(t));
     for(const f of fights){
       const key=h53([id,f,count,seed].join('|')),hit=J.get(key);
       if(hit!=null){scores[i].push(Number(hit));reused+=count;continue}
       pending.push({i,key});jobs.push({type:'v2auto',team:t,f,count,seed});
     }
   }
   for(let j=0;j<jobs.length;j+=256){
     const rows=await pool.runAll(jobs.slice(j,j+256),WA,{},count>=64?1:6);
     rows.forEach((v,k)=>{const {i,key}=pending[j+k];scores[i].push(v.points);J.set(key,String(v.points));tests+=count});
     J.flush();await check();
   }
   return scores.map((s,i)=>({t:variants[i],points:s.reduce((a,b)=>a+b,0),safe:s.filter(x=>x>=count*.9).length})).sort((a,b)=>b.safe-a.safe||b.points-a.points);
 }
 for(const w of MONDES){
  const lists=paquets.map(ps=>ps.flatMap(p=>p.f).filter(f=>mondeDe.get(f)===w.id));
  const fights=lists.flat();if(!fights.length)continue;
  const candidates=new Map();
  function add(ids){
    if(ids?.length!==3||!ids.every(id=>SAVE.owned[id]>0))return;
    const t=ids.map(id=>({...carte(id),g:[]}));
    if(allowed(G,t,cap))candidates.set(ids.join(','),t);
  }
  if(out.mode!=='direct')for(const rows of Object.values(out.meilleurs||{}))for(const r of rows.slice(0,3))add(r.ids);
  const local=new Map();
  for(const row of out.etages?.combats||[])if(mondeDe.get(row[0])===w.id&&row[2]>=0)local.set(row[2],(local.get(row[2])||0)+1);
  for(const [i] of [...local].sort((a,b)=>b[1]-a[1]).slice(0,4))add(out.etages.trios[i]);
  if(!candidates.size)continue;
  log('Modules · '+w.nom+' · '+fights.length+' combats restants');
  const sample=lists.flatMap(l=>l.slice(0,2));
  let best=(await judge([...candidates.values()],sample,4,23000))[0].t;
  if(options.length){
    for(let slot=0;slot<2;slot++)for(let k=0;k<3;k++){
      if(best[k].g.length!==slot||G.gearSlots(!!best[k].awakened)<=slot)continue;
      const variants=[best],seen=new Set();
      for(const m of options){
        if(m.uid&&best.some(c=>c.g.some(g=>g.uid===m.uid)))continue;
        const key=[m.id,m.r,m.lv].join('/');if(seen.has(key))continue;seen.add(key);
        const t=best.map((c,i)=>i===k?{...c,g:[...c.g,m]}:c);
        if(allowed(G,t,cap))variants.push(t);
      }
      const top=(await judge(variants,sample,2,31000)).slice(0,4).map(r=>r.t);
      if(!top.includes(best))top.unshift(best);
      best=(await judge(top,sample,12,37000))[0].t;
    }
  }
  const team=G.v2Dress?G.v2Dress(best):best;
  const cards=team.map(c=>{const x=G.CHAR_BY_ID[c.id];return {id:c.id,name:x.n,img:x.img,rarity:G.cardRarityForOwner(x,SAVE).name,gear:(c.g||[]).map(g=>{const def=G.GEAR.find(m=>m.id===g.id);return {id:g.id,name:def?.name||g.id,r:g.r,grade:G.GEAR_RAR_NAME[g.r],lv:g.lv,desc:def?.desc?.[g.r-1]}})}});
  let safe=0,points=0;const byDifficulty=[];
  for(const [k,l] of lists.entries()){
    if(!l.length)continue;
    const result=(await judge([best],l,n,51000))[0];
    points+=result.points;safe+=result.safe;byDifficulty.push({k,safe:result.safe,total:l.length});
  }
  worlds.push({id:w.id,name:w.nom,cards,safe,total:fights.length,points,byDifficulty});
 }
 return {fingerprint,kind,n,tests,reused,worlds};
}
