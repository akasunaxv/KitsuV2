import test from 'node:test';
import assert from 'node:assert/strict';
import {legalTeams,probes,sweep} from '../src/sweep.mjs';
import {queue} from '../src/queue.mjs';
test('trios sans doublons, plafond et premier indice nul',()=>{
 assert.deepEqual([...legalTeams([9,7,3,1],(i,j,k)=>i+j+k<=4)],[[9,7,3],[9,7,1]]);
 assert.deepEqual(probes([[],['y','b','a'],['x']],f=>({boss:f==='b'})),['a','b','x']);
});
test('reprise par lots, corruption et fin de flux',async()=>{
 const J=new Map();J.flush=()=>{};
 let calls=0;
 const run=(total=513)=>sweep({teams:Array.from({length:513},(_,i)=>[i,1000,1001]),total,
  carte:id=>({id}),WA:{},pool:{runAll:async jobs=>{calls++;assert.ok(jobs.length<=512);
   return jobs.map(({team:[{id}]})=>[id,-id,id])}},
  key:x=>x,J,check:async()=>{},log:()=>{},fights:['a','b']});
 const a=await run();assert.equal(a.tests,1026);assert.equal(calls,2);
 assert.equal(a.leaders[0][0],512);assert.equal(a.leaders[1][0],0);
 const b=await run();assert.equal(b.reused,a.tests);assert.equal(calls,2);
 assert.deepEqual(b.leaders,a.leaders);
 J.set([...J.keys()][0],'{"length":512}');
 assert.equal((await run()).tests,1024);await assert.rejects(run(514),/incohérent/);
});
test('file persistante, suspension et profil',()=>{
 let active=false,user='a',data=[];const launched=[];
 const open=()=>queue({read:()=>data,save:xs=>data=xs,profile:()=>user,busy:()=>active,start:(a,o)=>{active=true;launched.push([a,o])}});
 let q=open();
 const enqueue=action=>q.command({op:'add',action,options:{n:2}});
 assert.throws(()=>enqueue('admin'));
 enqueue('tour');enqueue('raid');enqueue('bench');
 q=open();assert.equal(q.state().running,false);
 const run=()=>q.command({op:'run'});
 run();run();assert.deepEqual(launched,[['tour',{n:2}]]);
 q.command({op:'pause'});active=false;q.finish(0);assert.equal(launched.length,1);
 run();active=false;q.finish(1);assert.equal(q.state().running,false);
 user='b';assert.match(run().error,/Profil/);assert.deepEqual(q.state().items,['bench']);
 user='a';run();active=false;q.finish(0);assert.equal(q.state().running,false);
 assert.deepEqual(launched.map(x=>x[0]),['tour','raid','bench']);
});
