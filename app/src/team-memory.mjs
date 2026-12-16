// Local recommendation learning. Scores are only compared inside the same scenario.
export const MEMORY_VERSION=1;
export const modes=['campaign','tower','raid','arena'];
const cap=128;
export function teamKey(t){
 return t.map(c=>Number(c.id)).sort((a,b)=>a-b).join(',');
}
export function configKey(t){
 return JSON.stringify(t.map(c=>[c.id,c.lv,c.stars,!!c.awakened,[...(c.lk||[])].sort(),(c.g||c.gear||[]).map(g=>[g.id,g.r,g.lv])]).sort((a,b)=>a[0]-b[0]));
}
export function teamFeatures(t){
 const ids=t.map(c=>Number(c.id)).sort((a,b)=>a-b),f=ids.map(id=>'card:'+id);
 for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)f.push('pair:'+ids[i]+':'+ids[j]);
 for(const c of t){
  if(c.awakened)f.push('awake:'+c.id);
  for(const g of c.g||c.gear||[])f.push('module:'+c.id+':'+g.id+':'+g.r);
  for(const k of c.lk||[])f.push('link:'+c.id+':'+k);
 }
 return [...new Set(f)];
}
export function validRecord(x){
 return x&&modes.includes(x.mode)&&typeof x.context==='string'&&Array.isArray(x.rows)&&x.rows.length>=2&&
  x.rows.every(r=>Number.isFinite(r.score)&&Array.isArray(r.team)&&r.team.length===3&&r.team.every(c=>Number.isSafeInteger(Number(c.id))&&Number(c.id)>0));
}
export function remember(records,record){
 if(!validRecord(record))return records||[];
 const compact={mode:record.mode,context:record.context,date:record.date||0,rows:record.rows.slice(0,12).map(r=>({score:r.score,team:r.team.map(c=>({id:Number(c.id),lv:c.lv,stars:c.stars,awakened:!!c.awakened,lk:c.lk||[],g:(c.g||c.gear||[]).map(g=>({id:g.id,r:g.r,lv:g.lv}))}))}))};
 return [compact,...(records||[]).filter(r=>validRecord(r)&&!(r.mode===compact.mode&&r.context===compact.context))].slice(0,cap);
}
export function fitTeams(records,mode){
 const stats=new Map();
 for(const r of (records||[]).filter(validRecord)){
  // Standardise inside each context, never compare raid wins with tower floors.
  const values=r.rows.map(x=>x.score),lo=Math.min(...values),hi=Math.max(...values);
  if(hi===lo)continue;
  const mean=values.reduce((a,b)=>a+b,0)/values.length,weight=r.mode===mode?1:.2;
  for(const row of r.rows){
   const relative=(row.score-mean)/(hi-lo);
   for(const f of teamFeatures(row.team)){
    const prev=stats.get(f)||{sum:0,n:0};
    prev.sum+=weight*relative;prev.n+=weight;stats.set(f,prev);
   }
  }
 }
 return stats;
}
export function predictTeam(stats,team){
 const f=teamFeatures(team);return f.reduce((s,k)=>{const x=stats.get(k);return s+(x?x.sum/(x.n+4):0)},0)/Math.max(1,f.length);
}
export function proposedTeams(records,mode,limit=24){
 const model=fitTeams(records,mode),seen=new Set(),out=[];
 const candidates=(records||[]).filter(validRecord).flatMap(r=>r.rows.map(x=>x.team));
 candidates.sort((a,b)=>predictTeam(model,b)-predictTeam(model,a)||teamKey(a).localeCompare(teamKey(b)));
 for(const team of candidates){
  const key=teamKey(team);if(seen.has(key))continue;seen.add(key);out.push(team.map(c=>c.id));
  if(out.length>=limit)break;
 }
 return out;
}
export function shortlistWithMemory(rows,limit,stats,order){
 const ranked=[...rows].sort(order),quota=stats?.size?Math.min(Math.floor(limit/5),limit-1):0;
 const selected=ranked.slice(0,limit-quota),seen=new Set(selected.map(r=>configKey(r.t)));
 const rest=[...ranked.slice(limit-quota)].sort((a,b)=>predictTeam(stats,b.t)-predictTeam(stats,a.t)||order(a,b));
 for(const r of rest){
  const key=configKey(r.t);if(seen.has(key))continue;seen.add(key);selected.push(r);if(selected.length>=limit)break;
 }
 return selected;
}
// The same validation draws are used for both proposals. Never promote on a tie.
export function comparePaired(control,candidate){
 if(!control.length||control.length!==candidate.length||control.some(x=>!Number.isFinite(x))||candidate.some(x=>!Number.isFinite(x)))throw Error('Échantillons incompatibles');
 const n=control.length,d=candidate.map((x,i)=>x-control[i]),delta=d.reduce((a,b)=>a+b,0)/n;
 const margin=n>1?1.96*Math.sqrt(d.reduce((s,x)=>s+(x-delta)**2,0)/(n*(n-1))):Infinity;
 const better=d.filter(x=>x>0).length,worse=d.filter(x=>x<0).length;
 return {n,delta,margin:Number.isFinite(margin)?margin:null,better,worse,positive:n>=32&&better>=5&&delta>margin};
}
