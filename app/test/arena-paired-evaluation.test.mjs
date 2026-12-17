import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateArenaPairs} from '../src/arena-paired-evaluation.mjs';
const match=(i=0,y=1)=>({id:'m'+i,patch:'patch-1',cluster:'player-'+i,cohort:'validation',resultSource:'server',outcome:y,outcomeAt:100,
 baseline:{commit:'old',p:.5,configuration:'config-'+i,seeds:'seed-list',predictedAt:50},
 candidate:{commit:'new',p:y?.8:.2,configuration:'config-'+i,seeds:'seed-list',predictedAt:60}});
const manifest=rows=>({patch:'patch-1',baselineCommit:'old',candidateCommit:'new',excludedIds:['diagnostic','pilot'],rows});
test('Paired metrics use the same real outcomes and separate calibration bins',()=>{
 const r=evaluateArenaPairs(manifest([match(0,1),match(1,0)]));
 assert.equal(r.n,2);assert.equal(r.metrics.brier.baseline,.25);
 assert.ok(Math.abs(r.metrics.brier.candidate-.04)<1e-12);
 assert.ok(Math.abs(r.metrics.brier.delta+.21)<1e-12);
 assert.ok(Math.abs(r.metrics.logLoss.candidate+Math.log(.8))<1e-12);
 assert.equal(r.metrics.accuracy.baseline,.5);assert.equal(r.metrics.accuracy.candidate,1);
 assert.equal(r.calibration.candidate[8].observedWinRate,1);
 assert.equal(r.calibration.candidate[2].observedWinRate,0);
 assert.equal(r.metrics.brier.interval95,null);
 assert.equal(r.status,'descriptive-only');
});
test('Paired evaluator rejects data leakage and mismatched conditions',()=>{
 for(const change of [
  r=>{r.id='diagnostic'},r=>{r.id='pilot'},r=>{r.patch='other'},
  r=>{r.cohort='pilot'},r=>{r.resultSource='replay'},r=>{r.outcome='draw'},
  r=>{r.candidate.seeds='other'},r=>{r.candidate.configuration='other'},
  r=>{r.candidate.predictedAt=100},r=>{r.candidate.commit='wrong'},
  r=>{r.candidate.p=1.1},r=>{r.cluster=''}
 ]){
  const r=match();change(r);assert.throws(()=>evaluateArenaPairs(manifest([r])));
 }
 assert.throws(()=>evaluateArenaPairs(manifest([match(),match()])));
});
test('Cluster intervals are deterministic and withheld for small cluster counts',()=>{
 const rows=Array.from({length:40},(_,i)=>match(i,i%2));
 const a=evaluateArenaPairs(manifest(rows)),b=evaluateArenaPairs(manifest(rows));
 assert.deepEqual(a.metrics,b.metrics);
 assert.ok(a.metrics.brier.interval95.every(x=>Math.abs(x+.21)<1e-12));
 const same=rows.map(r=>({...r,cluster:'one-player'}));
 assert.equal(evaluateArenaPairs(manifest(same)).metrics.brier.interval95,null);
});
test('Log loss stays finite at probabilities zero and one without clipping Brier',()=>{
 const r=match();r.baseline.p=0;r.candidate.p=1;
 const result=evaluateArenaPairs(manifest([r]));
 assert.equal(result.metrics.brier.baseline,1);assert.equal(result.metrics.brier.candidate,0);
 assert.ok(Number.isFinite(result.metrics.logLoss.baseline));
});
