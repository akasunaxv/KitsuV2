// Strategic audit and planning. Never changes the game or certifies hypothetical gains.
import {objectiveScore,goalOf} from './strategie.mjs';
export function auditPredictions(rows,version){
 const valid=(rows||[]).filter(x=>x.version===version&&Number.isFinite(x.prediction)&&x.prediction>=0&&x.prediction<=1&&[0,1].includes(x.win)&&(x.mode!=='arena'||x.predictionVerified===true&&x.outcomeSource==='server-winner-team'&&x.replayMatches===true));
 return ['campaign','arena','tower','raid'].map(mode=>{
  const data=valid.filter(x=>x.mode===mode).sort((a,b)=>a.t-b.t),n=data.length;
  const bins=Array.from({length:5},(_,i)=>({from:i/5,to:(i+1)/5,n:0,p:0,w:0}));
  for(const x of data){const b=bins[Math.min(4,Math.floor(x.prediction*5))];b.n++;b.p+=x.prediction;b.w+=x.win;}
  const split=Math.floor(n*.7),train=data.slice(0,split),test=data.slice(split);
  const mean=a=>a.length?a.reduce((s,x)=>s+x.prediction-x.win,0)/a.length:null;
  const brier=(a,shift=0)=>a.length?a.reduce((s,x)=>s+(Math.max(0,Math.min(1,x.prediction-shift))-x.win)**2,0)/a.length:null;
  const shift=Math.max(-.15,Math.min(.15,mean(train)??0));
  const baseline=brier(test),corrected=brier(test,shift);
  return {mode,n,brier:brier(data),bias:mean(data),unexpectedLosses:data.filter(x=>!x.win&&x.prediction>=.8).length,
    bins:bins.map(b=>({from:b.from,to:b.to,n:b.n,predicted:b.n?b.p/b.n:null,actual:b.n?b.w/b.n:null})),
    experiment:{train:train.length,test:test.length,shift,baseline,corrected,eligible:train.length>=30&&test.length>=20&&corrected+0.005<baseline,applied:false}};
 });
}
export function weaknessReport(rows,version){
 const map=new Map();
 for(const x of (rows||[]).filter(x=>x.version===version&&[0,1].includes(x.win)&&(x.mode!=='arena'||x.outcomeSource==='server-winner-team'))){
  const k=JSON.stringify([x.mode,x.fight,x.team]);const a=map.get(k)||{mode:x.mode,fight:x.fight,team:x.team,n:0,losses:0,unexpected:0,ko:0,late:0,enemySurvivors:0,details:0};
  a.n++;if(!x.win){a.losses++;if(x.prediction>=.8)a.unexpected++;if(x.final){a.details++;a.ko+=x.final.ko;a.late+=Number(x.final.turns>8);a.enemySurvivors+=x.final.enemies;}}map.set(k,a);
 }
 return [...map.values()].filter(x=>x.losses>0).sort((a,b)=>b.unexpected-a.unexpected||b.losses-a.losses).slice(0,30);
}
export function rankFarm(rows,budget=null){
 return (rows||[]).filter(x=>Number.isFinite(x.energy)&&x.energy>0&&Number.isFinite(x.xp)&&x.xp>=0&&x.cleared===true).map(x=>({...x,xpPerEnergy:x.xp/x.energy,runs:Number.isFinite(budget)&&budget>=0?Math.floor(budget/x.energy):null})).sort((a,b)=>b.xpPerEnergy-a.xpPerEnergy||a.energy-b.energy).slice(0,30);
}
export function nativeFarm(G,S,now=Date.now(),budget=null){
 if(!G||typeof G.fightCost!=='function'||typeof G.fightXp!=='function')return {rows:[],reason:'Récompenses natives indisponibles'};
 const rows=[];
 for(const w of G.ALL_WORLDS||[]){
  if(w.id==='halloween'&&Number.isFinite(G.HALLOWEEN_UNTIL)&&now>=G.HALLOWEEN_UNTIL)continue;
  for(const f of w.fights||[]){
   if(!(S?.pve?.stars?.[f.id]>0))continue;
   try{rows.push({id:f.id,name:f.t,world:w.name||w.id,energy:G.fightCost(f),xp:G.fightXp(f),cleared:true});}catch{}
  }
 }
 return {rows:rankFarm(rows,budget),reason:'XP par énergie, combats déjà réussis, récompenses natives. Victoire future non garantie ; drops de modules non vérifiés.'};
}
export function nativeAwakenings(G,S,now=Date.now(),observed=null){
 // The reduced desktop save is not sufficient to infer readiness from missing fields.
 if(!Array.isArray(observed))return {available:false,rows:[],reason:'Synchroniser le Coach pour lire les conditions natives sur la sauvegarde complète.'};
 const rows=[];
 for(const x of observed){if(!Number.isSafeInteger(x?.id)||!(S?.owned?.[x.id]>0)||!G?.CHAR_BY_ID?.[x.id])continue;
  rows.push({id:x.id,name:G.CHAR_BY_ID[x.id].n,ready:x.ready===true,cost:Number.isFinite(x.cost)&&x.cost>=0?x.cost:null,balance:Number.isFinite(x.balance)&&x.balance>=0?x.balance:null});
 }
 return {available:true,rows:rows.sort((a,b)=>Number(b.ready)-Number(a.ready)||a.id-b.id)};
}
export function nativeModuleCost(G,row){
 if(row?.type!=='upgrade'||!Number.isInteger(row.from)||![1,2,3].includes(row.grade))return null;
 try{const item={r:row.grade,lv:row.from},shards=G.gearUpCost(item),frags=G.gearUpFrags(item);return [shards,frags].every(x=>Number.isFinite(x)&&x>=0)?{shards,frags}:null;}catch{return null;}
}
// Exact enumeration of a bounded list of isolated scenarios. No additive gain claim.
export function budgetScenarios(actions,budget,goal='balanced'){
 if(!Number.isFinite(budget)||budget<0)return {error:'Budget invalide',scenarios:[]};
 const candidates=(actions||[]).filter(x=>typeof x.key==='string'&&Number.isFinite(x.cost)&&x.cost>=0&&x.cost<=budget&&Number.isFinite(objectiveScore(x.gains,goal))).map(x=>({...x,score:objectiveScore(x.gains,goal)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,24);
 let best=null,visited=0;
 function visit(start,chosen,cost){
  if(chosen.length){
   // Maximum isolated benefit is only a prioritisation heuristic, not a bound for joint combat.
   const priority=chosen.reduce((a,x)=>a+x.score,0);
   if(!best||priority>best.priority||priority===best.priority&&cost<best.cost)best={actions:chosen.slice(),cost,remaining:budget-cost,priority,jointGain:null};
   visited++;
  }
  if(chosen.length>=4)return;
  for(let i=start;i<candidates.length;i++){const x=candidates[i];if(cost+x.cost>budget||chosen.some(y=>y.key===x.key||y.conflict&&y.conflict===x.conflict))continue;visit(i+1,[...chosen,x],cost+x.cost);}
 }
 visit(0,[],0);
 return {goal:goalOf(goal),tested:visited,candidates:candidates.length,best,experimental:true,reason:'Priorité heuristique des actions isolées ; le gain combiné doit être re-simulé. Aucun achat.'};
}
export function calendar(jeu,now=Date.now()){
 const rows=[];
 for(const [kind,items] of [['banniere',jeu?.bannieres],['evenement',jeu?.evenements]])for(const x of Array.isArray(items)?items:[]){
  if(Number.isFinite(x.fin)&&x.fin>now)rows.push({kind,name:String(x.serie||x.titre||''),end:x.fin,remainingHours:(x.fin-now)/3600000,remaining:Number.isFinite(x.reste)?x.reste:null});
 }
 return rows.sort((a,b)=>a.end-b.end);
}
export function regressionReport(previous,current){
 if(!previous?.scenario||!current?.scenario||previous.profile!==current.profile||previous.scenario!==current.scenario)return {comparable:false,changes:[]};
 const changes=[];
 for(const k of ['campagne','arene','tour','raid']){
  const a=previous.modes?.[k],b=current.modes?.[k];if(!Number.isFinite(a)||!Number.isFinite(b))continue;
  const delta=b-a,threshold=k==='tour'?12:.03;if(delta<=-threshold)changes.push({mode:k,before:a,after:b,delta});
 }
 return {comparable:true,changes,warning:'Écart mesuré, pas preuve de régression causale.'};
}
export function diagnostic({engine,installed,save,script,invocation,job,now=Date.now()}){
 const issues=[];
 if(!engine)issues.push({level:'error',label:'Moteur non chargé'});
 if(installed&&engine&&installed!==engine)issues.push({level:'warning',label:'Redémarrer pour charger le nouveau moteur'});
 if(!save?.owned)issues.push({level:'error',label:'Synchroniser la collection'});
 else if(!Array.isArray(save.gear?.items))issues.push({level:'warning',label:'Inventaire des modules absent'});
 if(!script?.trouve)issues.push({level:'warning',label:'Script Coach non trouvé'});
 if(Number.isFinite(save?.t)&&now-save.t>86400000)issues.push({level:'warning',label:'Sauvegarde âgée de plus de 24 h'});
 if(!invocation?.mesure||invocation.aRefaire)issues.push({level:'warning',label:'Mesure d’invocation à actualiser'});
 if(job?.fin&&Number.isInteger(job.code)&&job.code!==0)issues.push({level:'error',label:'Dernier calcul interrompu ou en échec'});
 return {issues,checkedAt:now};
}
export function transcendencePreview(G,S,guide){
 const current=Number.isInteger(S?.rb?.n)?S.rb.n:0;
 const cap=n=>{try{const x=G?.powerCap({...S,rb:{...S.rb,n}});return Number.isFinite(x)?x:null}catch{return null}};
 return {current,next:current+1,capBefore:cap(current),capAfter:cap(current+1),guide:guide?.err?null:guide??null,ready:guide?.suivant===true,
  reason:guide?.suivant?'Projection sur le rapport du prochain palier, sans exécuter la Transcendance.':'Rapport du prochain palier absent : aucune progression garantie.'};
}
