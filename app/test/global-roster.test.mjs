import test from 'node:test';
import assert from 'node:assert/strict';
import {rosterCards} from '../src/search.mjs';

test('La collection globale contient uniquement MR, LR-X et LR',()=>{
 const save={
  owned:{1:1,2:1},
  lv:{1:{l:42},2:{l:80}},
  stars:{1:3,2:5},
  eveil:{aw:2,cartes:[1]},
 };
 const cards={
  1:{id:1,n:'LR possédée',r:'M'},
  2:{id:2,n:'UR possédée',r:'L'},
  3:{id:3,n:'LR-X globale',r:'M',awakenX:true},
  4:{id:4,n:'MR globale',r:'M',appearanceRarity:'MR'},
  5:{id:5,n:'LR globale',r:'M'},
  6:{id:6,n:'Prototype exclu',r:'M',awakenX:true,prototype:true},
  7:{id:7,n:'SSR exclue',r:'E'},
 };
 const G={
  CHAR_BY_ID:cards,
  cardRarityForOwner:c=>({name:c.r==='M'?'LR':c.r==='L'?'UR':'SSR'}),
  cardIsAwakened:(s,id)=>s.eveil.cartes.includes(id),
  withAwOf:s=>[{aw:s.eveil.aw}],
  baseCardId:id=>id,
  gearSlots:awakened=>awakened?2:1,
  cardPower:()=>100,
 };
 const global=rosterCards(G,save,'global');
 assert.deepEqual(global.map(c=>c.id),[1,3,4,5]);
 const owned=global.find(c=>c.id===1);
 assert.equal(owned.owned,true);
 assert.equal(owned.level,42);
 assert.equal(owned.lv,100);
 assert.equal(owned.stars,3);
 assert.equal(owned.awakened,true);
 for(const id of [3,4,5]){
  const card=global.find(c=>c.id===id);
  assert.equal(card.owned,false);
  assert.equal(card.lv,99);
  assert.equal(card.level,99);
  assert.equal(card.stars,0);
  assert.equal(card.awakened,id===3);assert.equal(card.slots,id===3?2:1);
 }
 assert.deepEqual(rosterCards(G,save,'owned').map(c=>c.id),[1]);
 assert.throws(()=>rosterCards(G,save,'invalid'),/Périmètre/);
});
