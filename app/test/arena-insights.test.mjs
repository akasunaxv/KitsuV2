import test from 'node:test';
import assert from 'node:assert/strict';
import {pairedCardResult,rankCardResults,styleRankings,gearVariants} from '../src/arena-insights.mjs';
import {learnArenaCalibration,arenaHistory} from '../../moteur/lib/arena-learning.mjs';
import {normalizeObservation,mergeObservations} from '../../moteur/lib/strategie.mjs';

test('Matched tier list: no rating without evidence, no discovery from a noisy small sample',()=>{
 const a=pairedCardResult({id:1,n:200,wins:160,referenceWins:80,contexts:3,appearances:0});
 const b=pairedCardResult({id:2,n:8,wins:8,referenceWins:0,contexts:1,appearances:0});
 const c=pairedCardResult({id:3,n:0,contexts:0,appearances:0});
 const rank=rankCardResults([a,b,c]);
 assert.equal(rank.unmeasured.length,1);
 assert.deepEqual(rank.discoveries.map(x=>x.id),[1]);
 assert.equal(a.delta,.4);assert.ok(a.interval[0]>0);
});
test('Measured offensive and defensive objectives remain separate',()=>{
 const rows=[{score:.8,fastWinRate:.6,remainingHp:.2,n:100},{score:.7,fastWinRate:.3,remainingHp:.7,n:100}];
 const x=styleRankings(rows);assert.equal(x.offensive[0].rank,1);assert.equal(x.defensive[0].rank,2);
});
test('Joint gear proposals preserve physical uniqueness and protect external modules',()=>{
 const a={id:'a',stockId:1},b={id:'b',stockId:2},protectedItem={id:'c',stockId:3};
 const team=[{id:1,slots:2,g:[a]},{id:2,slots:1,g:[b]},{id:3,slots:1,g:[]}];
 const legal=t=>{const ids=t.flatMap(c=>c.g.map(x=>x.stockId));return ids.length===new Set(ids).size&&t.every(c=>c.g.length<=c.slots);};
 const rows=gearVariants(team,[a,b,protectedItem],legal,{protect:new Set(['3']),limit:20});
 assert.ok(rows.some(x=>x.kind==='transfer'));assert.ok(rows.some(x=>x.kind==='swap'));
 assert.ok(rows.every(x=>legal(x.t)&&!x.t.some(c=>c.g.some(m=>m.stockId===3))));
 assert.ok(rows.length<=20);
});
test('Arena match history deduplicates stable match IDs; replay-only cannot calibrate',()=>{
 const x={t:100,ver:'v',f:'arena-1',source:'observed-game',mode:'arena',team:[1,2,3],enemy:[4,5,6],result:'win',preds:[.4],predictionVerified:true,evidence:[{index:2,card:1,kind:'skill',prediction:.4,samples:36}],replayOutcome:'win',outcomeSource:'server-winner-team'};
 const row=normalizeObservation(x);assert.equal(row.prediction,.4);assert.equal(row.replayMatches,true);
 assert.equal(normalizeObservation({...x,predictionVerified:false}).prediction,null);
 const replay={...x,outcomeSource:'replay-only'};
 assert.equal(mergeObservations([row],[{...replay,t:101}]).length,1);
 assert.equal(mergeObservations([row],[{...replay,t:101}])[0].outcomeSource,'server-winner-team');
 assert.equal(arenaHistory([normalizeObservation(replay)],'v').verifiedPredictions,0);
});
test('Calibration needs fresh independent matches and unseen opponents',()=>{
 const rows=Array.from({length:80},(_,i)=>({version:'v',mode:'arena',t:i+1,prediction:.9,win:i%2,predictionVerified:true,outcomeSource:'server-winner-team',replayMatches:true,enemy:i<56?[1,2,3]:[4,5,6+(i%3)]}));
 const insufficient=learnArenaCalibration(rows.slice(0,20),'v');assert.equal(insufficient.active,null);
 const model=learnArenaCalibration(rows,'v');assert.ok(model.active?.accepted);assert.equal(model.active.unseenCompositions,3);
 const repeated=rows.map((x,i)=>({...x,enemy:i<56?[1,2,3]:[4,5,6]}));assert.equal(learnArenaCalibration(repeated,'v').active,null);
 const history=arenaHistory(rows,'v',model);assert.equal(history.opponents.length,4);assert.equal(history.opponents.reduce((n,x)=>n+x.n,0),80);
 assert.equal(learnArenaCalibration(rows,'v',model),model);
 const replay=rows.map(x=>({...x,outcomeSource:'replay-only'}));assert.equal(learnArenaCalibration(replay,'v').active,null);
 const mismatch=rows.map(x=>({...x,replayMatches:false}));assert.equal(learnArenaCalibration(mismatch,'v').active,null);
 const known=rows.map(x=>({...x,enemy:[1,2,3]}));assert.equal(learnArenaCalibration(known,'v').active,null);
});
