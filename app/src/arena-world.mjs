// World Arena: explicit reference account, never the player's actual save.
// The native simulator still owns legality, links, gear and combat rules.
export function worldArenaProfile(){
  return {owned:{},lv:{},stars:{},lk:{},rb:{n:9},eveil:{aw:0,cartes:[]}};
}
export function worldArenaCards(G){
  return Object.entries(G.CHAR_BY_ID||{}).filter(([id,c])=>Number.isSafeInteger(+id)&&c&&!c.prototype)
    .map(([id,c])=>{
      id=+id;
      const rarity=c.appearanceRarity||(c.r==='M'?(c.awakenX?'LR-X':'LR'):c.r==='L'?(c.awakenX?'UR-X':'UR'):c.r==='E'?(c.awakenX?'SSR-X':'SSR'):c.r);
      const awakened=rarity==='LR-X',lv=awakened?100:99;
      return {id,name:c.n,img:c.img,rarity,base:G.baseCardId(id),awakened,aw:0,slots:Math.min(awakened?2:1,G.gearSlots(awakened)),stars:0,lv,level:lv,power:G.cardPower(id)};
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
      const limit=Math.min(16,n);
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
