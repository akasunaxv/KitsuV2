// Pure statistics and bounded search helpers. No actual player data or game actions.
export function pairedCardResult({wins,referenceWins,unresolved=0,referenceUnresolved=0,n,contexts,appearances,id,name,rarity,img}){
 if(!Number.isInteger(n)||n<=0)return {id,name,rarity,img,n:0,contexts:0,appearances,measured:false};
 const delta=(wins-referenceWins)/n;
 // Hoeffding bound for paired differences in [-1,1]. Conditional on the chosen panel.
 const radius=Math.sqrt(2*Math.log(40)/n);
 // Worst-case bounds for unknown outcomes: they may favour either configuration.
 const interval=[Math.max(-1,delta-referenceUnresolved/n-radius),Math.min(1,delta+unresolved/n+radius)];
 const tier=interval[0]>.1?'S':interval[0]>0?'A':interval[1]<0?'C':'B';
 return {id,name,rarity,img,n,contexts,appearances,measured:true,wins,referenceWins,unresolved,referenceUnresolved,delta,interval,tier};
}
export function rankCardResults(rows){
 const measured=rows.filter(x=>x.measured).sort((a,b)=>b.interval[0]-a.interval[0]||b.delta-a.delta||b.n-a.n||a.id-b.id);
 const unmeasured=rows.filter(x=>!x.measured);
 // A candidate is interesting, not proven universally stronger. Avoid ranking by rarity.
 const discoveries=measured.filter(x=>x.appearances===0&&x.contexts>=2&&x.interval[0]>0);
 return {measured,unmeasured,discoveries};
}
export function styleRankings(rows){
 const indexed=rows.map((r,i)=>({rank:i+1,score:r.score,fast:r.fastWinRate,hp:r.remainingHp,avgTurns:r.avgTurns,n:r.n}));
 const ranked=(key)=>indexed.filter(r=>Number.isFinite(r[key])).sort((a,b)=>b[key]-a[key]||b.score-a.score||a.rank-b.rank);
 return {offensive:ranked('fast'),defensive:ranked('hp')};
}
export function gearVariants(team,items,legal,{limit=24,protect=new Set()}={}){
 const out=[],seen=new Set(),itemKey=m=>JSON.stringify([m.id,m.r,m.lv,m.stockId??m.uid??null]);
 const signature=t=>JSON.stringify(t.map(c=>(c.g||[]).map(itemKey)));
 const baseline=signature(team);
 const add=(t,kind)=>{
  if(out.length>=limit||!legal(t))return;
  const key=signature(t);if(seen.has(key)||key===baseline)return;
  seen.add(key);out.push({t,kind});
 };
 // Try removing items, redistributing physically equipped objects, and adding replacements.
 for(let i=0;i<team.length;i++)for(let j=0;j<(team[i].g||[]).length;j++){
  const m=team[i].g[j];
  const base=team.map((c,k)=>({...c,g:k===i?c.g.filter((_,s)=>s!==j):[...(c.g||[])]}));
  add(base,'remove');
  for(let k=0;k<team.length;k++)if(k!==i){
   const next=base.map((c,b)=>b===k?{...c,g:[...c.g,m]}:c);
   if(next[k].g.length<=next[k].slots)add(next,'transfer');
   for(let z=0;z<base[k].g.length;z++){
    const swapped=base.map((c,b)=>b===i?{...c,g:[...c.g,base[k].g[z]]}:b===k?{...c,g:c.g.map((x,s)=>s===z?m:x)}:c);
    if(swapped[i].g.length<=swapped[i].slots)add(swapped,'swap');
   }
  }
 }
 for(const m of items){
  const uid=m.stockId??m.uid;
  if(uid!=null&&protect.has(String(uid)))continue;
  for(let k=0;k<team.length;k++)for(let j=0;j<Math.min(team[k].slots,(team[k].g||[]).length+1);j++){
   const next=team.map((c,b)=>b===k?{...c,g:[...c.g.slice(0,j),m,...c.g.slice(j+1)]}:c);
   add(next,'replace');if(out.length>=limit)return out;
  }
 }
 return out;
}

// Two physical items upgraded together. No additive gain estimate: caller must simulate t.
export function jointUpgradePlans(team,upgrades,legal,balance={}){
 const currency=['shards','frags'],known=x=>Number.isFinite(x)&&x>=0;
 const candidates=(upgrades||[]).filter(x=>currency.every(k=>known(x.cost?.[k]))&&
  x.item&&(x.item.stockId??x.item.uid)!=null&&Number.isInteger(x.slot)&&Number.isInteger(x.from)&&x.to===x.from+1);
 const results=[],seen=new Set();
 for(let i=0;i<candidates.length;i++)for(let j=i+1;j<candidates.length;j++){
  const actions=[candidates[i],candidates[j]];
  const keys=actions.map(x=>String(x.item.stockId??x.item.uid));
  if(keys[0]===keys[1])continue;
  const key=keys.slice().sort().join(':');if(seen.has(key))continue;
  let applied=0;
  const t=team.map(c=>({...c,g:(c.g||[]).map((m,slot)=>{
    const x=actions.find(a=>a.id===c.id&&a.slot===slot&&String(m.stockId??m.uid)===String(a.item.stockId??a.item.uid)&&m.lv===a.from);
    if(!x)return m;
    applied++;return {...m,lv:x.to};
  })}));
  if(applied!==2||!legal(t))continue;
  seen.add(key);
  const cost=Object.fromEntries(currency.map(k=>[k,actions.reduce((s,x)=>s+x.cost[k],0)]));
  const affordable=currency.every(k=>known(balance[k]))?currency.every(k=>cost[k]<=balance[k]):null;
  results.push({t,actions,cost,affordable});
 }
 return results;
}
