import test from 'node:test';
import assert from 'node:assert/strict';
import {allowed} from '../src/campaign.mjs';
import {valid} from '../src/search.mjs';
import {equippedEngine} from '../src/equipment.mjs';

const G={
 gearState:s=>s.gear, gearSlots:aw=>aw?2:1, gearLvMax:()=>5,
 gearPlace:(items,eq,id,slot,uid,slots)=>{
  if(slot>=slots)return 'slot';
  eq[id]??=[];eq[id][slot]=uid;return null;
 },
 gearTeamClash:()=>false, teamPowerSum:()=>40,
 gearPower:({eq})=>Object.values(eq).flat().length,
 GEAR:[{id:'a',on:true},{id:'b',on:true}],
 setupBattle:(_,t)=>t,setupTower:(_,t)=>t,createRaidCombat:t=>t,
};
const item=(uid,id='a')=>({uid,id,r:1,lv:0});
const cards=(modules=[])=>[{id:1,base:1,awakened:true,slots:2,g:modules},{id:2,base:2,slots:1,g:[]},{id:3,base:3,slots:1,g:[]}];
test('Deux emplacements et deux exemplaires distincts : contrôle natif dans les deux moteurs',()=>{
 const t=cards([item(1),item(2)]);
 assert.ok(allowed(G,t,42));assert.ok(valid(G,t,42));
 assert.ok(!allowed(G,t,41));assert.ok(!valid(G,t,41));
 const clash={...G,gearTeamClash:()=>true};
 assert.ok(!allowed(clash,t,42));assert.ok(!valid(clash,t,42));
});
test('Un exemplaire physique ne peut jamais être compté deux fois',()=>{
 for(const t of [cards([item(1),item('1')]),cards([{...item(2),stockId:'2'},item(2)])]){
  assert.ok(!allowed(G,t,64));assert.ok(!valid(G,t,64));
 }
 const t=cards([item(1)]);t[1].g=[item(1)];
 assert.ok(!allowed(G,t,64));assert.ok(!valid(G,t,64));
});
test('Équipement existant : UID texte, deux modules et conservation des modules sous le plafond',()=>{
 const save={owned:{1:1,2:1},gear:{items:[item('x'),item('y','b')],eq:{1:['x','y'],2:['x']}}};
 const raw=[{id:1,awakened:true},{id:2}];
 const engine=equippedEngine(G,save,{kind:'equipped'},42);
 assert.equal(engine.v2Dress(raw)[0].g.length,2);
 assert.equal(engine.v2Dress(raw)[1].g,undefined);
 assert.equal(equippedEngine(G,save,{kind:'equipped'},41).v2Dress(raw)[0].g.length,1);
 const explicit=cards([]);
 assert.equal(engine.v2Dress(explicit),explicit);
});
