import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {motorProvenance,inspectMotor,brainMotorPlan} from '../src/brain-motors.mjs';
const context={mode:'arena',roster:'owned',patch:'p',engineVersion:'v',profile:'a',context:'c'};
const provenance=motorProvenance({...context,engineFingerprint:'engine',evaluatorFingerprint:'eval',newTrials:42,reusedTrials:17});
const report={version:'v',rosterMode:'owned',brainProvenance:provenance};
test('Brain motor provenance cannot confer learning permission',()=>{
 assert.equal(provenance.eligibleForLearning,false);
 assert.equal(provenance.validation,'unverified');
 const status=inspectMotor({...report,brainProvenance:{...provenance,eligibleForLearning:true,validation:'certified'}},context);
 assert.equal(status.state,'unverified');assert.equal(status.usableForBrain,false);
 assert.equal(status.eligibleForLearning,false);assert.equal(status.provenance.newTrials,42);assert.equal(status.provenance.reusedTrials,17);
});
test('Brain explicitly distinguishes legacy, stale, wrong scope and absent reports',()=>{
 assert.equal(inspectMotor(null,context).state,'missing');
 assert.equal(inspectMotor({version:'v'},context).state,'legacy');
 assert.equal(inspectMotor(report,{...context,patch:'new'}).state,'stale');
 assert.equal(inspectMotor(report,{...context,profile:'changed'}).state,'stale');
 assert.equal(inspectMotor(report,{...context,context:'changed'}).state,'stale');
 assert.equal(inspectMotor(report,{...context,roster:'global'}).state,'mismatch');
 assert.equal(inspectMotor(report,{...context,mode:'raid'}).state,'mismatch');
});
test('All four modes have separate statuses and the PvP evidence gate remains closed',()=>{
 const plan=brainMotorPlan({patch:'p',engineVersion:'v',roster:'owned',reports:{arena:report},profiles:{arena:'a'},arenaContext:'c',
 journal:[{engineVersion:'p',mode:'pvp',observedPvp:true,resultSource:'server',result:'win'},{engineVersion:'old',mode:'pvp',observedPvp:true,resultSource:'server',result:'win'},{engineVersion:'p',mode:'pvp',observedPvp:true,resultSource:'replay',result:'win'}]});
 assert.deepEqual(plan.motors.map(x=>x.mode),['arena','campaign','tower','raid']);
 assert.equal(plan.rankedObservations,1);assert.equal(plan.learningReady,false);
 assert.equal(plan.priorities[0].id,'pvp');assert.equal(plan.invocation.state,'blocked');
});
test('Motor provenance rejects unknown modes and reports no invented counters',()=>{
 assert.throws(()=>motorProvenance({...context,mode:'unknown'}),/incomplet/);
 const p=motorProvenance({...context,newTrials:-1,reusedTrials:'42'});
 assert.equal(p.newTrials,null);assert.equal(p.reusedTrials,null);
});
test('The actual native producers and authenticated dashboard share the same contract',()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
 const native=read('../src/native-search.mjs'),prepare=read('../src/prepare.cjs'),server=read('../../moteur/serveur.mjs'),ui=read('../src/brain-dashboard.js');
 assert.ok(native.includes('result.brainProvenance=motorProvenance'));
 assert.ok(prepare.includes('out.brainProvenance=motorProvenance'));
 assert.ok(prepare.includes("'brain-motors.mjs'"));
 assert.ok(server.includes('brainMotorPlan({patch'));
 assert.ok(ui.includes('renderMotors(data.motors)'));
});
