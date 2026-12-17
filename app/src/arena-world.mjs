// World Arena: explicit reference account, never the player's actual save.
// The native simulator still owns legality, links, gear and combat rules.
export function worldArenaProfile(){
  return {owned:{},lv:{},stars:{},lk:{},rb:{n:9},eveil:{aw:0,cartes:[]}};
}
const WORLD_ARENA_RARITIES = new Set(['MR','LR-X','LR']);
function worldArenaRarity(c){
  if(c.appearanceRarity==='MR'||c.appearanceRarity==='LR-X')return c.appearanceRarity;
  return c.r==='M'?(c.awakenX?'LR-X':'LR'):c.r==='L'?(c.awakenX?'UR-X':'UR'):c.r==='E'?(c.awakenX?'SSR-X':'SSR'):c.r;
}
export function worldArenaCards(G){
  return Object.entries(G.CHAR_BY_ID||{}).filter(([id,c])=>Number.isSafeInteger(+id)&&c&&!c.prototype)
    .flatMap(([id,c])=>{
      id=+id;
      const rarity=worldArenaRarity(c);
      if(!WORLD_ARENA_RARITIES.has(rarity))return [];
      const awakened=rarity==='LR-X',lv=awakened?100:99;
      return [{id,name:c.n,img:c.img,rarity,base:G.baseCardId(id),awakened,aw:0,slots:Math.min(awakened?2:1,G.gearSlots(awakened)),stars:0,lv,level:lv,power:G.cardPower(id)}];
    }).sort((a,b)=>a.id-b.id);
}
// Bounded, deterministic search: each playable card gets its own search budget.
// Legal candidates only; never claim coverage for cards without a sampled legal trio.
export function worldCandidates(cards,legal,perCard=6,salt=0){
  if(cards.length<3)return [];
  const sorted=[...cards].sort((a,b)=>b.power-a.power||a.id-b.id);
  const cheap=[...sorted].reverse(),n=cards.length,seen=new Set(),out=[];
  // Track actual distinct legal candidates per card, including those sampled by another anchor.
  const coverage=new Map(cards.map(c=>[c.id,0]));
  const add=team=>{
    if(new Set(team.map(x=>x.base)).size!==3)return false;
    team.sort((x,y)=>x.id-y.id);
    const key=team.map(x=>x.id).join(',');
    if(seen.has(key)||!legal(team))return false;
    seen.add(key);out.push(team);
    for(const c of team)coverage.set(c.id,coverage.get(c.id)+1);
    return true;
  };
  for(let i=0;i<n;i++){
    const a=cards[i];
    for(let j=0;j<Math.min(n*2,96)&&coverage.get(a.id)<perCard;j++){
      const b=j%3===0?sorted[(i+j*7+salt)%n]:cards[(i+j*13+1+salt)%n];
      const c=j%3===1?cheap[(i+j*11+salt)%n]:cards[(i*3+j*17+2+salt)%n];
      add([a,b,c]);
    }
    // A high-power card may only fit with two cheaper partners. Bound this fallback too.
    if(!coverage.get(a.id)){
      const limit=Math.min(32,n);
      outer:for(let j=0;j<limit;j++)for(let k=j+1;k<limit;k++){
        if(add([a,cheap[j],cheap[k]]))break outer;
      }
    }
  }
  return out;
}
// Screening samples use pairs of sides against the same opponent. Explicit duels
// rotate all four side/order combinations in consecutive blocks of four.
export function worldTrialPlan(i,num,fieldLength,explicit=false){
  if(!Number.isInteger(i)||i<0||i>=num||!Number.isInteger(fieldLength)||fieldLength<1)throw Error('Échantillon Arène invalide');
  if(explicit)return {index:0,swap:i%2===1,reverse:Math.floor(i/2)%2===1};
  const pairs=Math.ceil(num/2),group=Math.floor(i/2),span=Math.min(pairs,fieldLength);
  const index=Math.min(fieldLength-1,Math.floor(((group%span+.5)*fieldLength)/span));
  const reverse=(Math.floor(group/span)+group%span)%2===1;
  return {index,swap:i%2===1,reverse};
}
export function wilson(wins,n){
  if(!Number.isInteger(n)||n<=0||!Number.isInteger(wins)||wins<0||wins>n)return null;
  const z=1.959963984540054,p=wins/n,d=1+z*z/n;
  const m=(p+z*z/(2*n))/d,h=z*Math.sqrt((p*(1-p)+z*z/(4*n))/n)/d;
  return [Math.max(0,m-h),Math.min(1,m+h)];
}
export function worldSummary(rows){
  const n=rows.reduce((s,x)=>s+x.n,0),wins=rows.reduce((s,x)=>s+x.points,0),unresolved=rows.reduce((s,x)=>s+(x.unresolved||0),0);
  return {n,wins,losses:n-wins-unresolved,unresolved,interval:wilson(wins,n),duelsWon:rows.filter(x=>x.points>x.n/2).length,duels:rows.length};
}

// Fixed opponent trials are prefix-stable across budgets. Store only aggregates in
// 16-trial blocks, never full battle traces. The caller provides an exact namespace.
export function worldFixedBatches(team,enemy,num,offset,evaluate,cache=null){
 if(!Number.isSafeInteger(num)||num<=0||!Number.isSafeInteger(offset))throw Error('Budget de duel invalide');
 const result={n:0,wins:0,unresolved:0,fast:0,hp:0,turns:0,newTrials:0,reusedTrials:0};
 const identity=cache?JSON.stringify(['world-fixed-v1',team,enemy,offset]):null;
 const good=(x,n)=>x&&x.n===n&&Number.isInteger(x.wins)&&x.wins>=0&&Number.isInteger(x.unresolved)&&x.unresolved>=0&&x.wins+x.unresolved<=n&&Number.isInteger(x.fast)&&x.fast>=0&&x.fast<=x.wins&&Number.isFinite(x.hp)&&x.hp>=0&&x.hp<=n+1e-8&&Number.isFinite(x.turns)&&x.turns>=0;
 for(let start=0;start<num;start+=16){
  const n=Math.min(16,num-start),key=identity?identity+':'+start+':'+n:null;
  let block=key?cache.get(key):null;
  if(good(block,n)){result.reusedTrials+=n;}
  else{
   block={n,wins:0,unresolved:0,fast:0,hp:0,turns:0};
   for(let i=start;i<start+n;i++){
    const seed=(Math.imul(i+1,1580030173)^Math.imul(offset,2971215073))>>>0;
    const r=evaluate(seed,i%2===1,Math.floor(i/2)%2===1);
    block.wins+=r.win;block.unresolved+=r.unresolved;block.fast+=r.fast;block.hp+=r.hp;block.turns+=r.turns;
   }
   if(!good(block,n))throw Error('Résultat du moteur Arène invalide');
   result.newTrials+=n;
   if(key)cache.set(key,block);
  }
  for(const k of ['n','wins','unresolved','fast','hp','turns'])result[k]+=block[k];
 }
 return result;
}
export function splitWorldPanels(panels){
 // The audit panel is not used for selection, equipment tuning or card tiers.
 if(panels.length>=12)return {
  screen:panels.filter((_,i)=>i%2===0&&i%6!==0),
  ranking:panels.filter((_,i)=>i%2===1),
  audit:panels.filter((_,i)=>i%6===0)
 };
 if(panels.length>=4)return {screen:panels.filter((_,i)=>i%2===0),ranking:panels.filter((_,i)=>i%2===1),audit:[]};
 return {screen:panels,ranking:panels,audit:[]};
}
// Keep the strong majority and reserve a small quota for novel card coverage.
export function diverseWorldRows(rows,limit,order){
 const ranked=[...rows].sort(order),quota=Math.min(Math.floor(limit/4),Math.max(0,ranked.length-limit));
 const chosen=ranked.slice(0,limit-quota),rest=ranked.slice(limit-quota),frequency=new Map();
 const add=x=>{for(const c of x.t)frequency.set(c.id,(frequency.get(c.id)||0)+1);};
 chosen.forEach(add);
 while(chosen.length<limit&&rest.length){
  // A novelty slot cannot jump more than two wins in the initial eight-trial round.
  const floor=rest[0].score-.25;let best=0,bestNovelty=-Infinity;
  for(let i=0;i<rest.length&&rest[i].score>=floor;i++){
   const novelty=rest[i].t.reduce((s,c)=>s+1/(1+(frequency.get(c.id)||0)),0);
   if(novelty>bestNovelty){bestNovelty=novelty;best=i;}
  }
  const row=rest.splice(best,1)[0];chosen.push(row);add(row);
 }
 return chosen.sort(order);
}
