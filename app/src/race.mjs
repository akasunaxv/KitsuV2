// Reproducible sample from legal ranks. Reserve space for the current squad,
// prior winners, every reachable card, same-series teams and high-stat teams.
export function sampleRanks({ranks,tri,index,ids,limit,priority=[],power,series}){
 const size=index?.size??ranks?.length??tri.length/3;
 if(size<=limit)return ranks;
 const pos=[0,0,0];
 function read(i){
  if(index){index.at(i,pos);return i}
  const r=ranks?ranks[i]:i;
  pos[0]=tri[3*r];pos[1]=tri[3*r+1];pos[2]=tri[3*r+2];return r;
 }
 const chosen=new Set(),covered=new Set(),wanted=new Set(priority.filter(t=>t?.length===3).map(t=>[...t].sort((a,b)=>a-b).join()));
 const weight=ids.map(power),families=ids.map(series),focus=new Set([...wanted].map(k=>Number(k.split(',')[0])));
 const add=r=>{if(chosen.size<limit)chosen.add(r)};
 // Maintain a bounded shortlist in each of two strata.
 const lists=[[],[]],threshold=[-Infinity,-Infinity],n=Math.max(1,Math.floor(limit/5));
 const prune=k=>{
  lists[k].sort((a,b)=>b.p-a.p||a.r-b.r);
  if(lists[k].length>=n){lists[k].length=n;threshold[k]=lists[k][n-1].p}
 };
 for(let i=0;i<size;i++){
  const r=read(i),a=pos[0],b=pos[1],c=pos[2];
  if(focus.has(ids[a])&&wanted.has([ids[a],ids[b],ids[c]].join()))add(r);
  const k=Number(!!families[a]&&families[a]===families[b]&&families[b]===families[c]);
  const p=weight[a]+weight[b]+weight[c];
  if(p>threshold[k]){lists[k].push({r,p});if(lists[k].length>=n*2)prune(k)}
 }
 // A coprime stride visits each admissible rank once, with bounded memory.
 const gcd=(a,b)=>b?gcd(b,a%b):a;
 let step=Math.floor(size*.618034);
 while(gcd(step,size)!==1)step++;
 for(let i=0,j=step;i<size&&covered.size<ids.length&&chosen.size<limit*.4;i++,j=(j+step)%size){
  const r=read(j),a=pos[0],b=pos[1],c=pos[2];
  if(!covered.has(a)||!covered.has(b)||!covered.has(c)){add(r);covered.add(a);covered.add(b);covered.add(c)}
 }
 for(const k of [1,0]){prune(k);for(const x of lists[k])add(x.r)}
 for(let i=0,j=step;i<size&&chosen.size<limit;i++,j=(j+step)%size)add(ranks?ranks[j]:j);
 return index?Float64Array.from(chosen):Int32Array.from(chosen);
}
export function raceLimit(mode){
 if(mode==="wide")return 768;
 return mode==='quick'?768:mode==='deep'?6144:Infinity;
}
export function reduceRace(alive,mode,round,score,objectives){
 const cap=(mode==='quick'||mode==='wide')?[48,16,8]:mode==='deep'?[512,128,48,24]:null;
 if(!cap||!objectives.length)return alive;
 const limit=cap[Math.min(round,cap.length-1)];
 if(alive.length<=limit)return alive;
 const lanes=objectives.map(o=>alive.map(t=>({t,p:score(t,o).p})).sort((a,b)=>b.p-a.p||a.t-b.t));
 const chosen=new Set();
 for(let i=0;chosen.size<limit;i++)for(const lane of lanes){
  chosen.add(lane[i].t);if(chosen.size===limit)break;
 }
 return [...chosen];
}
