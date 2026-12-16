import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleRanks,raceLimit,reduceRace} from '../src/race.mjs';
import {splitStats,interval} from '../src/campaign.mjs';
import {fightGuide,storeReport} from '../src/report.mjs';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('Échantillon déterministe, admissible, prioritaire et diversifié',()=>{
 const ids=Array.from({length:26},(_,i)=>i+1),tri=[];
 for(let a=0;a<24;a++)for(let b=a+1;b<25;b++)for(let c=b+1;c<26;c++)tri.push(a,b,c);
 const ranks=Int32Array.from(Array.from({length:tri.length/3},(_,i)=>i).filter(i=>i%5!==1));
 const q={ids,tri,limit:raceLimit('quick'),ranks,priority:[[3,2,1]],power:i=>i,series:i=>Math.floor(i/7)};
 const a=sampleRanks(q);assert.ok(a.includes(0));assert.equal(new Set(a).size,768);
 assert.deepEqual(a,sampleRanks(q));assert.ok(a.every(i=>ranks.includes(i)));
 assert.equal(new Set([...a].flatMap(i=>tri.slice(3*i,3*i+3))).size,26);
 assert.equal(sampleRanks({...q,limit:raceLimit('night')}),ranks);
});
test('Les spécialistes des difficultés survivent au premier tri',()=>{
 const entries=Array.from({length:120},(_,i)=>i);
 const score=(t,o)=>({p:1-Math.abs(t-o)/120});
 const list=reduceRace(entries,'quick',2,score,[0,45,119]);
 assert.equal(list.length,8);for(const id of [0,45,119])assert.ok(list.includes(id));
 assert.equal(reduceRace(entries,'custom',2,score,[0]),entries);
});
test('Un taux observé à 90 % ne garantit pas la fiabilité du combat',()=>{
 const rows=[64,58,4].map((points,i)=>({points,wins:64,ko:0,late:0,cycles:300,boss:!i,alternative:{points:59}}));
 const s=splitStats(rows,64);assert.equal(s.safe,2);assert.equal(s.robust,1);assert.equal(s.uncertain,1);
 assert.equal(s.bosses.total,1);assert.equal(s.rescued,1);assert.equal(interval(1,0),null);
});
test('Coach limité au bon profil, moteur et combat, y compris les modules de remplacement',()=>{
 const cards=[1,2,3].map(id=>({id,gear:[],lv:99}));
 const alt=cards.map(c=>({...c,gear:[{name:'Orbe',grade:'rare',lv:1}]}));
 const data={version:'v',modulesV2:{fingerprint:'a',n:64,worlds:[{cards,details:[{f:'x',points:40,k:2,alternative:{choice:0,points:59}}],byDifficulty:[{k:2,alternatives:[alt]}]}]}};
 for(const args of [['x','b','v'],['y','a','v'],['x','a','z']])assert.equal(fightGuide(data,...args),null);
 const r=fightGuide(data,'x','a','v');assert.equal(r.alternative.team[1].gear[0],'Orbe rare +1');
});
test('Historique limité et isolé par collection',()=>{
 const d=mkdtempSync(join(tmpdir(),'kv65-')),file=join(d,'s');
 try{
  for(let i=0;i<11;i++)storeReport(file,{version:'v',date:i,modulesV2:{fingerprint:'a',n:1,manifest:{},worlds:[{total:1,points:1,safe:1}]}});
  assert.equal(JSON.parse(readFileSync(file)).modulesV2.changes.length,8);
  storeReport(file,{version:'v',modulesV2:{fingerprint:'b',manifest:{fingerprint:'b'},worlds:[]}});
  assert.equal(JSON.parse(readFileSync(file)).modulesV2.history,undefined);
 }finally{rmSync(d,{force:true,recursive:true})}
});
