import {createHash} from 'node:crypto';
import {ARENA_BASELINE} from './arena-paired-trials.mjs';
// Stage 1: evaluation of frozen, paired real-match predictions. No model training.
const EPS=1e-6;
const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
const probability=p=>typeof p==='number'&&Number.isFinite(p)&&p>=0&&p<=1;
const nonempty=x=>typeof x==='string'&&x.trim().length>0;
const clip=p=>Math.max(EPS,Math.min(1-EPS,p));
const logLoss=(p,y)=>-(y*Math.log(clip(p))+(1-y)*Math.log1p(-clip(p)));
const measures=(p,y)=>({brier:(p-y)**2,logLoss:logLoss(p,y),accuracy:Number(Number(p>=.5)===y)});
function calibration(rows,key){
 const bins=Array.from({length:10},(_,i)=>({from:i/10,to:(i+1)/10,n:0,p:0,y:0}));
 for(const row of rows){const p=row[key].p,b=bins[Math.min(9,Math.floor(p*10))];b.n++;b.p+=p;b.y+=row.outcome;}
 return bins.map(({from,to,n,p,y})=>({from,to,n,meanPrediction:n?p/n:null,observedWinRate:n?y/n:null}));
}
function clusterInterval(groups,key,seed=17321){
 // Paired cluster bootstrap, sampling whole player groups with replacement.
 // Approximate percentile interval; not a sequential stopping rule.
 if(groups.length<40)return null;
 const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const summary=groups.map(g=>({n:g.length,total:g.reduce((s,r)=>s+r.delta[key],0)}));
 const estimates=[];
 for(let b=0;b<10000;b++){
  let total=0,n=0;
  for(let i=0;i<summary.length;i++){const x=summary[Math.floor(rng()*summary.length)];total+=x.total;n+=x.n;}
  estimates.push(total/n);
 }
 estimates.sort((a,b)=>a-b);
 return [estimates[249],estimates[9749]];
}
export function evaluateArenaPairs({patch,baselineCommit,candidateCommit,excludedIds,rows}={}){
 if(!nonempty(patch)||!nonempty(baselineCommit)||!nonempty(candidateCommit)||baselineCommit===candidateCommit||
    !Array.isArray(excludedIds)||!Array.isArray(rows)||!rows.length)throw Error('Missing frozen evaluation manifest');
 const seen=new Set(),excluded=new Set(excludedIds),clusters=new Map(),paired=[];
 for(const row of rows){
  if(!row||!nonempty(row.id)||seen.has(row.id)||excluded.has(row.id))throw Error('Duplicate or excluded match');
  if(row.patch!==patch||row.cohort!=='validation'||!nonempty(row.cluster)||row.resultSource!=='server'||
     ![0,1].includes(row.outcome)||!Number.isFinite(row.outcomeAt))throw Error('Invalid real validation match');
  const a=row.baseline,b=row.candidate;
  if(!a||!b||a.commit!==baselineCommit||b.commit!==candidateCommit||
     !probability(a.p)||!probability(b.p)||!nonempty(a.configuration)||a.configuration!==b.configuration||
     !nonempty(a.seeds)||a.seeds!==b.seeds||!Number.isFinite(a.predictedAt)||!Number.isFinite(b.predictedAt)||
     a.predictedAt>=row.outcomeAt||b.predictedAt>=row.outcomeAt)throw Error('Unpaired or retrospective predictions');
  seen.add(row.id);
  const old=measures(a.p,row.outcome),next=measures(b.p,row.outcome);
  const delta=Object.fromEntries(Object.keys(old).map(k=>[k,next[k]-old[k]]));
  const result={...row,old,next,delta};paired.push(result);
  const group=clusters.get(row.cluster)||[];group.push(result);clusters.set(row.cluster,group);
 }
 const groups=[...clusters.values()];
 const metrics=Object.fromEntries(['brier','logLoss','accuracy'].map(key=>[key,{
  baseline:mean(paired.map(r=>r.old[key])),candidate:mean(paired.map(r=>r.next[key])),
  delta:mean(paired.map(r=>r.delta[key])),interval95:clusterInterval(groups,key)
 }]));
 return {n:paired.length,clusters:groups.length,patch,baselineCommit,candidateCommit,
  metrics,calibration:{baseline:calibration(paired,'baseline'),candidate:calibration(paired,'candidate')},
  intervalMethod:'Approximate paired player-cluster percentile bootstrap, 10000 replicates; withheld below 40 clusters',
  status:'descriptive-only',note:'Manifest checks do not prove independence, cohort adequacy, or authentic timestamps. No automatic release decision.'};
}

// Seal the complete prediction ledger before attaching outcomes. Archive the digest
// independently. A hash cannot certify chronology, identity or independence.
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const validId=x=>nonempty(x)&&x===x.trim();
export function arenaLedgerDigest({patch,baselineCommit,candidateCommit,excludedIds,rows}={}){
 if(!validId(patch)||baselineCommit!==ARENA_BASELINE||!validId(candidateCommit)||
    !/^[a-f0-9]{40}$/.test(candidateCommit)||candidateCommit===baselineCommit||
    !Array.isArray(excludedIds)||excludedIds.length<10||!excludedIds.every(validId)||
    new Set(excludedIds).size!==excludedIds.length||!Array.isArray(rows)||!rows.length)
  throw Error('Invalid baseline or diagnostic exclusion list');
 const used=new Set(excludedIds);
 const ledger=[];
 for(const r of rows){
  if(!validId(r?.id)||used.has(r.id)||!validId(r.cluster)||r.patch!==patch||r.cohort!=='validation')
   throw Error('Invalid validation cohort');
  used.add(r.id);
  const a=r.baseline,b=r.candidate;
  if(!a||!b||a.commit!==baselineCommit||b.commit!==candidateCommit||
     !validId(a.configuration)||a.configuration!==b.configuration||!validId(a.seeds)||a.seeds!==b.seeds||
     ![a,b].every(x=>probability(x.p)&&Number.isSafeInteger(x.predictedAt)&&x.predictedAt>0))
   throw Error('Invalid prediction pair');
  ledger.push([r.id,r.cluster,a.configuration,a.seeds,a.p,a.predictedAt,b.p,b.predictedAt]);
 }
 return digest(['arena-ledger-v1',patch,baselineCommit,candidateCommit,excludedIds,ledger]);
}
export function evaluateFrozenArenaPairs(manifest,archivedDigest){
 if(arenaLedgerDigest(manifest)!==archivedDigest)throw Error('Prediction ledger changed');
 for(const r of manifest.rows){
  if(!Number.isSafeInteger(r.outcomeAt)||r.conflicting===true)throw Error('Unreliable outcome');
 }
 return {...evaluateArenaPairs(manifest),ledgerDigest:archivedDigest};
}
