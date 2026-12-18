import test from 'node:test';
import assert from 'node:assert/strict';
import {personalCollection,keepCalculation} from '../../moteur/lib/personal-collection.mjs';
const G={CHAR_BY_ID:{1:{r:'M',n:'LR'},2:{r:'M',n:'Éveillée',appearanceRarity:'LR-X'},3:{r:'M',n:'MR',appearanceRarity:'MR-X'},4:{r:'L',n:'UR'},5:{r:'M',n:'Non possédée'}},GEAR_BY_ID:{blade:{name:'Lame'}}};
const s={owned:{1:1,2:2,3:1,4:4,5:0},stars:{1:6},lv:{1:{l:99}},rb:{n:2},t:400,token:'masqué',gear:{items:[{id:'blade',uid:20,r:2,lv:3},{id:'blade',uid:21,r:3,lv:0},{id:'old_item',uid:22,r:1,lv:0}],eq:{1:[21]}}};
test('exports only actual personal cards and physical stock, preserving duplicate stock and equipped slot, with no secrets',()=>{
 const r=personalCollection(G,s);assert.deepEqual(r.cards.map(c=>[c.id,c.rarity,c.count]),[[1,'LR',1],[2,'LR-X',2],[3,'MR',1]]);
 assert.equal(r.cards[2].awakened,true);assert.equal(r.cards[0].level,99);assert.equal(r.cards[0].stars,6);
 assert.equal(r.moduleCount,3);assert.deepEqual(r.modules[1].equipped,{cardId:1,slot:1});assert.equal(r.modules[0].equipped,null);assert.equal(r.modules[2].name,null);assert.doesNotMatch(JSON.stringify(r),/masqué|token|uid/);
});
test('unknown inventory is not an empty inventory and changed LR are reflected',()=>{
 assert.equal(personalCollection(G,{...s,gear:null}).modules,null);
 assert.deepEqual(personalCollection(G,{...s,gear:{items:[]}}).modules,[]);
 assert.deepEqual(personalCollection(G,{...s,owned:{2:1,5:1}}).cards.map(c=>c.id),[2,5]);assert.equal(personalCollection(G,null),null);
});
test('transcendence uses next personal tier, compatible reports only, forced rerun and missing-save guard',()=>{
 for(const r of [null,{provisional:true},{palier:2,suivant:false}]){const job=keepCalculation(s,r);assert.equal(job.palier,3);assert.equal(job.v2.roster,'owned');assert.equal(job.v2.kind,'stock');assert.equal(job.v2.replay,true);}
 const r={palier:3,suivant:true};assert.equal(keepCalculation(s,r),null);assert.equal(keepCalculation(s,r,true).palier,3);
 assert.throws(()=>keepCalculation({owned:{}},null));assert.throws(()=>keepCalculation({...s,rb:{n:20}},null));
});
