// Adapt the Coach's requests to the native evaluator, without changing its score journal.
export function starsOf(B,st,r,priorKO=false){
 if(!r.win)return 0;
 if(r.perfect&&!priorKO)return 3;
 return Math.min(2,Math.max(1,3-B.allies(st).filter(u=>!u.alive).length));
}
export function coachFight(G,auto,j){
 const B=G.BC;let n=0,win=0,s2=0,s3=0;
 const fight=G.EVENT_FIGHTS?.[j.fights[0]]||G.findFight(j.fights[0]);
 if(!fight)throw Error('Combat inconnu.');
 for(const seed of j.seeds){
  const st=G.setupBattle(fight,j.team,seed).st,r=auto(G,st),stars=starsOf(B,st,r);
  n++;win+=Number(r.win);s2+=Number(stars>=2);s3+=Number(stars===3);
  if(j.strict&&stars!==3)break;
 }
 return {n,win,s2,s3};
}
export function coachRoll(G,auto,j){
 const B=G.BC;
 return j.cands.map(c=>{
  let n=0,win=0,s2=0,s3=0,hp=0;
  for(let r=0;r<j.n;r++){
   const st=JSON.parse(j.st),u=st.units.find(x=>x.key===j.key),target=st.units.find(x=>x.key===c.tgt);
   if(!u?.alive||u.side!=='ally'||!B.legal(st,u,c.kind,target||null))break;
   // Paired samples across candidate actions. The requested actor has already started its turn.
   st.rng=B.seeded((j.seed+r*7919)>>>0);
   const before=B.allies(st).some(x=>!x.alive);
   const ev=B.act(st,u,c.kind,B.needsTarget(u,c.kind)?target:undefined);
   const priorKO=before||!!ev?.some(e=>e.t==='ko'&&e.dst?.side==='ally')||B.allies(st).some(x=>!x.alive);
   const result=auto(G,st,!!j.pvp),stars=starsOf(B,st,result,priorKO);
   n++;win+=Number(result.win);s2+=Number(stars>=2);s3+=Number(stars===3);
   if(result.win){const allies=B.allies(st),max=allies.reduce((a,x)=>a+x.maxHp,0);hp+=max?allies.reduce((a,x)=>a+(x.alive?Math.max(0,x.hp):0),0)/max:0}
  }
  return {i:c.i,n,win,s2,s3,hp};
 });
}
// Use physical instances from the synchronized inventory only. Never invent gear.
export function coachTeam(G,save,team,valid,pvp=false){
 if(!Array.isArray(team)||team.length!==3||!team.every(c=>Number.isSafeInteger(c.id)&&save.owned?.[c.id]>0))throw Error('Trio non possédé ou invalide.');
 const cap=G.powerCap(save),ids=team.map(c=>c.id),plan=G.linkPlan(ids,save.lk||{}).kept;
 const base=team.map(c=>({...c,base:G.baseCardId(c.id),slots:G.gearSlots(!!c.awakened),lk:(plan[c.id]||[]).map(G.linkKey),g:[]}));
 if(!valid(G,base,cap,pvp))throw Error('Trio hors limite ou incompatible.');
 if(!Array.isArray(save.gear?.items))return base;
 const stock=G.gearState(structuredClone(save)),items=new Map(stock.items.map(m=>[String(m.uid),m]));
 let out=base;
 for(let k=0;k<3;k++)for(const uid of stock.eq?.[base[k].id]||[]){
  const m=items.get(String(uid));if(!m||out[k].g.length>=out[k].slots)continue;
  const next=out.map((c,i)=>i===k?{...c,g:[...c.g,{...m,stockId:m.uid}]}:c);
  if(valid(G,next,cap,pvp))out=next;
 }
 return out;
}
export async function quickArena({G,save,ids,pool,inspect,valid,scenes,log=()=>{}}){
 if(ids.length!==3||new Set(ids).size!==3)throw Error('Sélectionne les trois cartes adverses.');
 const {cards,cap}=inspect(G,save),enemy=scenes(G,{mode:'arena',enemy:ids,cap})[0].team;
 const preferred=(save.team||[]).filter(id=>cards.some(c=>c.id===id));
 const roster=[...new Set([...preferred,...cards.slice().sort((a,b)=>b.power-a.power||b.level-a.level||a.id-b.id).map(c=>c.id)])].slice(0,10);
 const candidates=[];
 for(let a=0;a<roster.length;a++)for(let b=a+1;b<roster.length;b++)for(let c=b+1;c<roster.length;c++){
  const t=[roster[a],roster[b],roster[c]].map(id=>{const x=cards.find(y=>y.id===id);return {...x,lv:x.level,g:[]}});
  try{candidates.push(coachTeam(G,save,t,valid,true))}catch{/* illegal lineup */}
 }
 if(!candidates.length)throw Error('Aucun trio admissible.');
 const grade=async(teams,n,offset)=>{
  const rows=await pool.runAll(teams.map(team=>({type:'coachDuel',team,enemy,seeds:Array.from({length:n},(_,i)=>(offset+i*7919)>>>0)})),{}, {},4);
  return rows.map((r,i)=>({team:teams[i],...r})).sort((a,b)=>b.win/b.n-a.win/a.n);
 };
 const screen=await grade(candidates,4,92000),final=await grade(screen.slice(0,3).map(x=>x.team),32,181000);
 log('Coach Arène · '+candidates.length+' trios présélectionnés');
 return {source:'kitsuv2-auto',estimated:true,inventoryKnown:Array.isArray(save.gear?.items),trios:candidates.length,ranking:final.map(r=>({ids:r.team.map(c=>c.id),noms:r.team.map(c=>G.CHAR_BY_ID[c.id].n),score:Math.round(1000*r.win/r.n)/10,n:r.n,wins:r.win}))};
}
