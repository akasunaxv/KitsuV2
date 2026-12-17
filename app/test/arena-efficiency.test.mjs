import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {worldFixedBatches,splitWorldPanels,diverseWorldRows} from '../src/arena-world.mjs';
import {pairedCardResult} from '../src/arena-insights.mjs';
import {openScoreCache} from '../src/score-cache.mjs';

const team=[{id:1,g:[]},{id:2,g:[]},{id:3,g:[]}],enemy=[{id:4},{id:5},{id:6}];
const simulate=(seed,swap,reverse)=>{const unresolved=+(seed%13===0),win=+(unresolved===0&&(seed%3===0)!==swap);return {win,unresolved,fast:+(win&&reverse),hp:win?.75:.25,turns:5};};
const measured=r=>Object.fromEntries(['n','wins','unresolved','fast','hp','turns'].map(k=>[k,r[k]]));
test('Fixed-duel blocks reuse exactly 64 trials when extending to 128',()=>{
 const map=new Map(),cache={get:k=>map.get(k),set:(k,v)=>map.set(k,v)};
 const first=worldFixedBatches(team,enemy,64,1000,simulate,cache);
 assert.equal(first.newTrials,64);
 const second=worldFixedBatches(team,enemy,128,1000,simulate,cache);
 assert.equal(second.newTrials,64);assert.equal(second.reusedTrials,64);
 assert.deepEqual(measured(second),measured(worldFixedBatches(team,enemy,128,1000,simulate)));
 assert.equal(worldFixedBatches(team,enemy,128,1000,simulate,cache).newTrials,0);
 assert.equal(worldFixedBatches(team,[...enemy].reverse(),64,1000,simulate,cache).reusedTrials,0);
 assert.equal(worldFixedBatches(team,enemy,64,1001,simulate,cache).reusedTrials,0);
 const changed=team.map((c,i)=>i===0?{...c,stars:1}:c);
 assert.equal(worldFixedBatches(changed,enemy,64,1000,simulate,cache).reusedTrials,0);
});
test('Third panel is disjoint from tuning and ranking',()=>{
 const panels=Array.from({length:48},(_,i)=>i),s=splitWorldPanels(panels);
 assert.equal(s.screen.length,16);assert.equal(s.ranking.length,24);assert.equal(s.audit.length,8);
 assert.equal(new Set([...s.screen,...s.ranking,...s.audit]).size,48);
 assert.equal(splitWorldPanels([1,2,3]).audit.length,0);
 assert.equal(splitWorldPanels([1,2,3,4]).audit.length,0);
});
test('Diversity quota retains the strong majority and can rescue different cards',()=>{
 const rows=Array.from({length:12},(_,i)=>({score:i<9?1:.875,t:(i<9?[1,2,3+i]:[40+i,60+i,80+i]).map(id=>({id}))}));
 const selected=diverseWorldRows(rows,8,(a,b)=>b.score-a.score);
 assert.equal(selected.length,8);assert.ok(rows.slice(0,6).every(x=>selected.includes(x)));
 assert.ok(selected.some(r=>r.score===.875));
});
test('Unresolved reference outcomes prevent optimistic tier promotion',()=>{
 const r=pairedCardResult({wins:90,referenceWins:10,n:100,contexts:3,appearances:0,referenceUnresolved:80});
 assert.ok(r.interval[0]<0);assert.equal(r.tier,'B');
});
test('Disk cache persists exact blocks across process sessions and overwrites invalid records',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'kitsu-score-')),file=join(dir,'scores.sqlite');
 let db;
 try{
  db=await openScoreCache(file,{cacheKiB:1024,flushEvery:2});
  const adapter={get:k=>JSON.parse(db.get(k)??'null'),set:(k,v)=>db.set(k,JSON.stringify(v))};
  worldFixedBatches(team,enemy,64,1000,simulate,adapter);
  assert.equal(db.taille(),4);db.close();db=null;
  db=await openScoreCache(file,{cacheKiB:1024});
  const r=worldFixedBatches(team,enemy,128,1000,simulate,adapter);
  assert.equal(r.reusedTrials,64);assert.equal(r.newTrials,64);assert.equal(db.taille(),8);
  db.set('invalid','bad');db.set('invalid','good');assert.equal(db.get('invalid'),'good');
  assert.equal(db.cacheKiB,1024);
 }finally{db?.close();rmSync(dir,{recursive:true,force:true});}
});
