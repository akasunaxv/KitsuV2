// Personal strategic intelligence: observations are separate from synthetic trials.
export const MODES=['gainPve','gainPvp','gainTour','gainRaid'];
export const GOALS={balanced:[1,1,1,0.5],campaign:[1,0,0,0],pve:[3,0,2,1],pvp:[0,1,0,0],tower:[0,0,1,0],raid:[0,0,0,1]};
export const goalOf=x=>Object.hasOwn(GOALS,x)?x:'balanced';
export const modeWeight=(goal,key)=>GOALS[goalOf(goal)][MODES.indexOf(key)]??0;
export function objectiveScore(g,goal='balanced'){
  let sum=0,w=0;
  for(const [i,key] of MODES.entries()){
    const weight=GOALS[goalOf(goal)][i];if(!weight)continue;
    if(!Number.isFinite(g?.[key]))return null;
    sum+=weight*g[key]/(key==='gainTour'?4:1);w+=weight;
  }
  return w?Math.round(sum/w*100)/100:null;
}
export function normalizeObservation(x){
  if(!x||!Number.isSafeInteger(x.t)||x.t<=0||typeof x.f!=='string'||!x.f||x.f.length>200||
     typeof x.ver!=='string'||!x.ver||x.ver.length>200||!['win','lose'].includes(x.result)||
     x.source!=='observed-game'||!['campaign','arena','tower','raid'].includes(x.mode)||!Array.isArray(x.team)||x.team.length!==3||
     new Set(x.team).size!==3||!x.team.every(id=>Number.isSafeInteger(id)&&id>0))return null;
  const prediction=x.preds?.[0]??null;
  if(prediction==null&&x.mode!=='raid'||prediction!=null&&(!Number.isFinite(prediction)||prediction<0||prediction>1))return null;
  const final=x.final&&['ko','enemies','turns'].every(k=>Number.isSafeInteger(x.final[k])&&x.final[k]>=0)?{ko:Math.min(3,x.final.ko),enemies:Math.min(100,x.final.enemies),turns:Math.min(10000,x.final.turns)}:null;
  return {key:JSON.stringify([x.ver,x.t,x.f,x.team]),t:x.t,version:x.ver,fight:x.f,mode:x.mode,team:x.team.slice(),win:Number(x.result==='win'),prediction,final};
}
export function mergeObservations(old,incoming,limit=3000){
  const map=new Map((Array.isArray(old)?old:[]).filter(x=>typeof x?.key==='string'&&Array.isArray(x.team)&&(Number.isFinite(x.prediction)||x.mode==='raid'&&x.prediction==null)&&[0,1].includes(x.win)).map(x=>[x.key,x]));
  for(const x of (Array.isArray(incoming)?incoming:[]).slice(-300)){const row=normalizeObservation(x);if(row)map.set(row.key,row);}
  return [...map.values()].sort((a,b)=>a.t-b.t).slice(-limit);
}
export function observedModel(rows,version,mode='campaign'){
  const current=(rows||[]).filter(x=>x.version===version&&x.mode===mode&&Number.isFinite(x.prediction));
  const stats=new Map(),add=(k,x)=>{const a=stats.get(k)||{n:0,wins:0,pred:0};a.n++;a.wins+=x.win;a.pred+=x.prediction;stats.set(k,a);};
  for(const x of current){
    const ids=x.team.slice().sort((a,b)=>a-b);
    for(const id of ids)add('c:'+id,x);
    for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)add('p:'+ids[i]+':'+ids[j],x);
  }
  const signals=[...stats].filter(([,x])=>x.n>=10).map(([key,x])=>({key,n:x.n,winRate:x.wins/x.n,predicted:x.pred/x.n,residual:(x.wins-x.pred)/(x.n+20)})).sort((a,b)=>b.residual-a.residual);
  return {n:current.length,wins:current.reduce((a,x)=>a+x.win,0),meanPrediction:current.length?current.reduce((a,x)=>a+x.prediction,0)/current.length:null,signals};
}
export function observedPrior(model,team){
  const ids=team.map(c=>c.id).sort((a,b)=>a-b),keys=ids.map(id=>'c:'+id);
  for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)keys.push('p:'+ids[i]+':'+ids[j]);
  const m=model?.priorMap??new Map((model?.signals||[]).map(x=>[x.key,x.residual]));
  return keys.reduce((a,k)=>a+(m.get(k)||0),0)/Math.max(1,keys.length);
}
export function underratedCards(catalogue,mode='gainPve'){
  return (catalogue?.cartes||[]).filter(c=>c.mesuree&&!c.duplicate&&Number.isFinite(c[mode])&&c[mode]>(mode==='gainTour'?12:3)&&c.globalFresh?.[mode]===true&&c.globalRanks?.[mode]==null)
    .sort((a,b)=>b[mode]-a[mode]).slice(0,20).map(c=>({id:c.id,carte:c.carte,gain:c[mode],mode,reason:'Gain personnel mesuré ; absence du podium global ne prouve pas une sous-évaluation.'}));
}
export function moduleDelta(mode,before,after){
  if(!Number.isFinite(before)||!Number.isFinite(after))return null;
  return Math.round((after-before)*(mode==='tower'?1:100)*10)/10;
}
export function investmentPreview({gains,cost,available,goal='balanced',conditional=false}){
  const score=objectiveScore(gains,goal);
  const known=Number.isFinite(cost)&&cost>=0;
  const funds=Number.isFinite(available)&&available>=0;
  return {score,cost:known?cost:null,remaining:known&&funds?available-cost:null,affordable:known&&funds?available>=cost:null,
    per1000:known&&cost>0&&score!=null?Math.round(score*100000/cost)/100:null,conditional,advice:conditional?'Projection conditionnelle, pas une probabilité d’obtention.':'Gain isolé estimé ; non cumulable sans nouvelle simulation.'};
}

export function goalBanner(b,goal,legacy=false){
  const cards=(b.cartes||[]).map(c=>({...c,objectiveGain:objectiveScore(c,goal)}));
  const ranked=cards.filter(c=>Number.isFinite(c.objectiveGain)).sort((a,b)=>b.objectiveGain-a.objectiveGain||a.id-b.id);
  if(!ranked.length&&legacy&&b.meilleure)return {...b,objectiveGain:b.meilleure.gain??null};
  return {...b,cartes:cards,meilleure:ranked[0]??null,objectiveGain:ranked[0]?.objectiveGain??null};
}
