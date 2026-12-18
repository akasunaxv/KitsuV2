// Fixed memory shortlist. Every eligible combination receives the same probes.
export function* legalTeams(ids,ok){
 for(let a=0;a<ids.length;a++)for(let b=a+1;b<ids.length;b++)for(let c=b+1;c<ids.length;c++)
  if(ok(a,b,c))yield [ids[a],ids[b],ids[c]];
}
export function probes(lists,meta){
 return lists.flatMap(l=>{
  const sorted=[...l].sort((a,b)=>a.localeCompare(b));
  const boss=sorted.filter(f=>meta(f).boss),normal=sorted.filter(f=>!meta(f).boss);
  return [normal[Math.floor(normal.length*.41)],boss[Math.floor(boss.length*.78)]||normal[Math.floor(normal.length*.89)]].filter((x,i,a)=>x&&a.indexOf(x)===i);
 });
}
export async function sweep({teams,fights,carte,pool,WA,log,total,J,key,check}){
 if(!fights.length)return {tested:0,tests:0,reused:0,leaders:[]};
 const started=Date.now(),lanes=[[],[],[]];
 let tested=0,tests=0,reused=0,batch=[],lastLogged=0;
 const logEvery=Math.max(512,Math.ceil((Number(total)||512)/200));
 const trim=()=>lanes.forEach((lane,i)=>{lane.sort((a,b)=>b.score[i]-a.score[i]||b.score[0]-a.score[0]||a.rank-b.rank);lane.length=Math.min(48,lane.length)});
 async function flush(){
  const stamp=key(JSON.stringify(batch)),count=batch.length*fights.length;
  let rows;
  try{rows=JSON.parse(J.get(stamp))}catch{/* incomplete */}
  if(!Array.isArray(rows)||rows.length!==batch.length||!rows.every(r=>Array.isArray(r)&&r.length===3&&r.every(Number.isFinite))){
   rows=await pool.runAll(batch.map(ids=>({type:'survey',team:ids.map(id=>carte(id)),fights})),WA,{},12);
   J.set(stamp,JSON.stringify(rows));J.flush();tests+=count;
  }else reused+=count;
  for(let i=0;i<batch.length;i++){
   const entry={ids:batch[i],score:rows[i],rank:tested++};
   for(const lane of lanes)lane.push(entry);
  }
  trim();batch=[];
  if(tested===total||tested-lastLogged>=logEvery){
   log('Balayage auto '+tested+'/'+total+' · '+Math.round((Date.now()-started)/1000*(total-tested)/tested)+' s restantes');
   lastLogged=tested;
  }
  await check();
 }
 for(const ids of teams){batch.push(ids);if(batch.length===512)await flush()}
 if(batch.length)await flush();
 if(tested!==total)throw Error('Nombre de trios incohérent');
 const leaders=new Map();
 for(let i=0;i<48;i++)for(const lane of lanes)if(lane[i])leaders.set(lane[i].rank,lane[i].ids);
 return {tested,tests,reused,leaders:[...leaders.values()],fights,elapsedMs:Date.now()-started};
}

// One index per worker. Preserve native ordering and restore the full catalog
// before any job whose complete roster is unknown.
export function campaignIndex(G){
 const all=G.LINKS.slice(),byId=new Map(),fights=new Map();
 for(const [i,l] of all.entries())for(const id of l.ids){
  if(!byId.has(id))byId.set(id,[]);
  byId.get(id).push(i);
 }
 let last=null;
 function focus(team){
  const key=team?team.map(c=>c.id).join(','):null;
  if(last===key)return;
  if(!team)G.LINKS.splice(0,G.LINKS.length,...all);
  else{
   const set=new Set();
   for(const c of team)for(const id of [c.id,G.baseCardId(c.id)])for(const i of byId.get(id)||[])set.add(i);
   G.LINKS.length=0;
   for(const i of [...set].sort((a,b)=>a-b))G.LINKS.push(all[i]);
  }
  last=key;
 }
 function fight(id){
  if(!fights.has(id)){
   if(fights.size>=512)fights.clear();
   fights.set(id,G.findFight(id));
  }
  return fights.get(id);
 }
 return {focus,fight};
}
