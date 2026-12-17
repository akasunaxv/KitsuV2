import test from 'node:test';
import assert from 'node:assert/strict';
import {inspect,rosterCards} from '../src/search.mjs';

test('La collection globale contient uniquement MR, LR-X et LR, avec les X éveillées',()=>{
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
  7:{id:7,n:'SSR globale',r:'E'},
  8:{id:8,n:'UR-X globale',r:'L',awakenX:true},
  9:{id:9,n:'SSR-X globale',r:'E',awakenX:true},
  10:{id:10,n:'Rareté non jouable',r:'S'},
  11:{id:11,n:'Carte exclusive Raid',r:'M',raidExclusive:true},
 };
 const G={
  CHAR_BY_ID:cards,
  cardRarityForOwner:c=>({name:c.r==='M'?(c.awakenX?'LR-X':'LR'):c.r==='L'?(c.awakenX?'UR-X':'UR'):(c.awakenX?'SSR-X':'SSR')}),
  cardIsAwakened:(s,id)=>s.eveil.cartes.includes(id),
  withAwOf:s=>[{aw:s.eveil.aw}],
  baseCardId:id=>id,
  gearSlots:awakened=>awakened?2:1,
  cardPower:()=>100,
 };
 const global=rosterCards(G,save,'global');
 assert.deepEqual(global.map(c=>c.id),[1,3,4,5,11]);
 const theoretical=global.find(c=>c.id===1);
 assert.equal(theoretical.owned,true);
 assert.equal(theoretical.level,99);
 assert.equal(theoretical.lv,99);
 assert.equal(theoretical.stars,0);
 assert.equal(theoretical.awakened,false);
 assert.equal(theoretical.aw,0);
 assert.ok(!global.some(c=>c.id===2),'UR possédée exclue du catalogue compétitif');
 const personal=rosterCards(G,save,'owned').find(c=>c.id===1);
 assert.equal(personal.level,42);
 assert.equal(personal.lv,100);
 assert.equal(personal.stars,3);
 assert.equal(personal.awakened,true);
 for(const id of [3,4,5,11]){
  const card=global.find(c=>c.id===id);
  assert.equal(card.owned,false);
  assert.equal(card.level,id===3?100:99);
  assert.equal(card.stars,0);
  assert.equal(card.awakened,id===3);
  assert.equal(card.lv,id===3?100:99);
  assert.equal(card.slots,id===3?2:1);
 }
 assert.deepEqual(rosterCards(G,save,'owned').map(c=>c.id),[1]);
 assert.ok(rosterCards(G,save,'global','tower').some(c=>c.id===11));
 assert.ok(!rosterCards(G,save,'global','raid').some(c=>c.id===11));
 assert.throws(()=>rosterCards(G,save,'invalid'),/Périmètre/);
});

test('Le trio conseillé limite le calcul natif aux trois cartes sélectionnées',()=>{
 const cards={
  1:{id:1,n:'LR 1',r:'M'},
  2:{id:2,n:'LR 2',r:'M'},
  3:{id:3,n:'LR 3',r:'M'},
  4:{id:4,n:'LR 4',r:'M'},
 };
 const G={
  CHAR_BY_ID:cards,
  cardRarityForOwner:c=>c.r==='M'?'LR':c.r==='L'?'UR':'SSR',
  cardIsAwakened:()=>false,
  withAwOf:()=>[{aw:0}],
  gearSlots:()=>1,
  baseCardId:id=>id,
  cardPower:()=>100,
  GEAR:[],
  GEAR_RULES:{CRAFT:{}},
  gearState:()=>({items:[]}),
  powerCap:()=>100,
  WORLDS:[],
  RAIDS:[],
 };
 const save={owned:{1:1,2:1,3:1,4:1},lv:{},stars:{},gear:{items:[],eq:{}}};
 const result=inspect(G,save,{mode:'tower',roster:'owned',cards:[1,3,4]});
 assert.deepEqual(result.cards.map(c=>c.id),[1,3,4]);
 assert.throws(()=>inspect(G,save,{mode:'tower',roster:'owned',cards:[1,3]}),/exactement trois/);
 assert.throws(()=>inspect(G,save,{mode:'tower',roster:'owned',cards:[1,3,99]}),/plus disponible/);
});
