import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENA_BASELINE,createArenaTrialPlan,runArenaTrialPlan} from '../src/arena-paired-trials.mjs';
const scenario={allies:[{id:1},{id:2},{id:3}],opponents:[{id:4},{id:5},{id:6}],reverseOrder:false,cap:64};
const makePlan=(maxLooks=1)=>createArenaTrialPlan({patch:'fixture-patch',engineHash:'a'.repeat(64),candidateCommit:'b'.repeat(40),scenario,maxLooks});
const adapters=(plan,simulateA,simulateB)=>({
 baseline:{commit:ARENA_BASELINE,patch:plan.patch,engineHash:plan.engineHash,validate:()=>true,simulate:simulateA},
 candidate:{commit:plan.candidateCommit,patch:plan.patch,engineHash:plan.engineHash,validate:()=>true,simulate:simulateB}
});
test('paired trial plan fixes the official baseline, scenario and common seed list',async()=>{
 const p=makePlan(),a=[],b=[],order=[];
 const result=await runArenaTrialPlan(p,adapters(p,(s,seed)=>{assert.deepEqual(s,scenario);a.push(seed);order.push('a');return 'win'},(s,seed)=>{assert.deepEqual(s,scenario);b.push(seed);order.push('b');return 'loss'}));
 assert.deepEqual(a,p.seeds);assert.deepEqual(b,p.seeds);assert.deepEqual(order.slice(0,4),['a','b','b','a']);
 assert.equal(result.pairs,1000);assert.equal(result.newSimulations,2000);assert.equal(result.reusedSimulations,0);
 assert.equal(result.baseline.probability,1);assert.equal(result.candidate.probability,0);
 assert.equal(result.precisionReached,false);assert.equal(result.status,'local-monte-carlo-insufficient');
 assert.ok(result.differenceInterval95[1]<0);assert.ok(result.wallMs>=0);
});
test('predeclared stopping respects simultaneous bounds and unresolved trials',async()=>{
 const p=makePlan(20);
 const a=await runArenaTrialPlan(p,adapters(p,(_s,seed)=>seed%2?'win':'loss',(_s,seed)=>seed%2?'win':'loss'));
 assert.ok(a.precisionReached);assert.ok(a.pairs>1000&&a.pairs<=20000);assert.equal(a.pairs%1000,0);
 assert.ok(a.baseline.halfWidth<=.02&&a.candidate.halfWidth<=.02);
 assert.ok(a.differenceInterval95[0]<=0&&a.differenceInterval95[1]>=0);
 const q=makePlan(2),r=await runArenaTrialPlan(q,adapters(q,()=> 'unresolved',()=> 'win'));
 assert.equal(r.baseline.probability,null);assert.deepEqual(r.baseline.interval95,[0,1]);
 assert.equal(r.precisionReached,false);assert.equal(r.pairs,2000);
});
test('rejects altered configuration, seeds, wrong adapter patch, and invalid outcomes',async()=>{
 const p=makePlan(),both=adapters(p,()=> 'win',()=> 'win');
 const q=structuredClone(p);q.scenario.allies[0].id=99;await assert.rejects(runArenaTrialPlan(q,both),/Modified configuration/);
 const r=structuredClone(p);r.seeds[0]=(r.seeds[0]+1)>>>0;await assert.rejects(runArenaTrialPlan(r,both),/Modified configuration or seeds/);
 const wrong=adapters(p,()=> 'win',()=> 'win');wrong.candidate.patch='other';await assert.rejects(runArenaTrialPlan(p,wrong),/identity/);
 const invalid=adapters(p,()=> 'win',()=>true);await assert.rejects(runArenaTrialPlan(p,invalid),/Invalid simulation result/);
 const illegal=adapters(p,()=> 'win',()=> 'win');illegal.baseline.validate=()=>false;await assert.rejects(runArenaTrialPlan(p,illegal),/rejected/);
});
test('each trial receives an isolated scenario object',async()=>{
 const p=makePlan();
 const r=await runArenaTrialPlan(p,adapters(p,s=>{s.allies[0].id=999;return 'loss'},s=>{assert.equal(s.allies[0].id,1);return 'win'}));
 assert.equal(p.scenario.allies[0].id,1);assert.equal(r.candidate.win,1000);
});
