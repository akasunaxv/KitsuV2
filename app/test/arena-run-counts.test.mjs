import test from 'node:test';
import assert from 'node:assert/strict';
import {worldTrialAccounting,worldRunCounts} from '../src/arena-world.mjs';
test('trio accounting counts unique card identities, not gear variants or ordering',()=>{
 const a=worldTrialAccounting(),t=[{id:1},{id:2},{id:3}],other=[{id:1},{id:2},{id:4}];
 a.record(t,8,0);a.record([...t].reverse(),16,0);a.record(t.map(c=>({...c,g:[{id:99}]})),0,8);a.record(other,0,16);
 assert.deepEqual(a.summary(),{newTrios:1,reusedTrios:2,uniqueTrios:2});
});
test('completed report reuse never re-announces historical simulations as fresh',()=>{
 const old={newTrios:10,reusedTrios:3,uniqueTrios:12};
 const r=worldRunCounts({newDuels:0,reusedDuels:512,reportReusedDuels:512,trios:old,reusedReport:true});
 assert.deepEqual(r,{newDuels:0,reusedDuels:512,totalDuels:512,journalReusedDuels:0,reportReusedDuels:512,newTrios:0,reusedTrios:12,uniqueTrios:12,reusedReport:true});
});
test('journal counts remain distinct from full-report reuse, unknown historical trio counts remain unknown',()=>{
 const r=worldRunCounts({newDuels:128,reusedDuels:64,trios:{newTrios:5,reusedTrios:2,uniqueTrios:6}});
 assert.equal(r.totalDuels,192);assert.equal(r.journalReusedDuels,64);assert.equal(r.reportReusedDuels,0);assert.equal(r.uniqueTrios,6);
 assert.equal(worldRunCounts({newDuels:0,reusedDuels:64,reusedReport:true,reportReusedDuels:64}).reusedTrios,null);
 assert.throws(()=>worldRunCounts({newDuels:1,reusedDuels:1,reportReusedDuels:2}));
});
test('generated candidate proposals reconcile with unique, invalid and repeated proposals',async()=>{
 const {worldCandidates}=await import('../src/arena-world.mjs');
 const cards=Array.from({length:6},(_,i)=>({id:i+1,base:i+1,power:1,seriesKey:'one'})),d={};
 worldCandidates(cards,()=>true,2,29,{diagnostics:d,seedTeams:[[1,2,3],[3,2,1],[1,1,2]]});
 assert.equal(d.generatedProposals,d.uniqueCandidatesExamined+(d.duplicateProposals||0)+(d.duplicateCardIds||0)+(d.invalidShape||0));
 assert.ok(d.duplicateProposals>0&&d.duplicateCardIds>0);
});
