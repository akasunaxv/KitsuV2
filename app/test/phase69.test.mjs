import test from 'node:test';
import assert from 'node:assert/strict';
import {observed} from '../src/roster.mjs';
import {campaignIndex} from '../src/sweep.mjs';
import {trainDuel,restoreModel,transfer} from '../src/learner.mjs';
import {compatible,fingerprint,sameCollection} from '../src/signature.mjs';
import {guideChoices} from '../src/report.mjs';

test('Décision décisive au 6e tour, validation et restauration',()=>{
 const u={id:1,side:'ally',alive:true},foe={id:2,alive:true};
 const B={nextActor:()=>u,startTurn:()=>({}),autoGear:()=>null,autoChoice:()=>({kind:'rest'}),
  outcome:s=>s.step>=6,tauntOf:()=>[],foes:()=>[foe],canPay:()=>true,canSkill:()=>false,canUlt:()=>false,
  needsTarget:(u,k)=>k==='basic',act:(s,u,k,t)=>{s.step++;s.win=s.step===6&&k==='basic'&&t===foe}};
 const run=previous=>{
  const it=trainDuel(()=>({step:0,units:[]}),s=>s,B,previous);let r;
  do{r=it.next()}while(!r.done);return r.value;
 };
 const first=run();assert.equal(first.depth,6);assert.equal(first.wins,256);
 assert.equal(first.active,1);assert.equal(first.paths.at(-1).target,2);
 const second=run(first);assert.equal(second.accepted,false);
 assert.equal(second.active,1);assert.equal(second.generation,2);
 const restored=restoreModel({...second,active:0,paths:[],policy:{}},1);
 assert.deepEqual(restored.policy,first.policy);assert.equal(restored.generation,2);
 assert.deepEqual(restored.paths,first.paths);assert.throws(()=>restoreModel(second,2));
});
test('Historique compatible conservé entre versions du moteur',()=>{
 const old={advisor:'6.9.5',engine:['v'],collection:'c',modules:'m',settings:'s'};
 const next={...old,advisor:'6.9.6'};
 assert.ok(sameCollection(old,next));
 assert.ok(compatible(old,next));
 assert.ok(sameCollection(old,{...next,modules:'changed'}));
 assert.ok(!compatible(old,{...next,modules:'changed'}));
});
test('Transfert entre duels • ignorer les votes contradictoires',()=>{
 const a={policy:{k:{kind:'basic'}}},b={policy:{k:{kind:'rest'}}};
 assert.deepEqual(transfer([a,b]),{});
 assert.deepEqual(transfer([a,a,b]),a.policy);
});
test('Raids et Arène • saisie des statistiques et contrôle des emplacements',()=>{
 const G={AWAKEN_MAX:5,gearSlots:on=>on?2:1,baseCardId:id=>id,GEAR:[{id:'a',on:true}],gearLvMax:()=>3,GEAR_RAR_NAME:{}};
 const full={lv:100,stars:7,awakened:true,aw:3};
 assert.equal(observed(G,1,full,['a/1/1']).stars,7);
 assert.equal(observed({...G,GEAR:[{id:'a',on:true},{id:'b',on:true}]},1,full,['a/1/1','b/1/1']).g.length,2);
 assert.throws(()=>observed(G,1,{lv:100}));
 assert.throws(()=>observed(G,1,full,['a/1/4']));
 assert.throws(()=>observed(G,1,{},['a/1/1','a/1/2']));
 assert.throws(()=>observed(G,1,full,['','a/1/1']));
});
test('Index par fil • changement de trio, ordre et restauration',()=>{
 const links=[{ids:[1,2]},{ids:[3,4]},{ids:[1,3]}],G={LINKS:[...links],baseCardId:id=>id,findFight:id=>({id})};
 const idx=campaignIndex(G);
 idx.focus([{id:1}]);assert.deepEqual(G.LINKS,[links[0],links[2]]);
 idx.focus([{id:3}]);assert.deepEqual(G.LINKS,links.slice(1));
 idx.focus(null);assert.deepEqual(G.LINKS,links);assert.equal(idx.fight('f'),idx.fight('f'));
});
test('Coach • ne prioriser que les spécialistes confirmés au seuil',()=>{
 const plan={n:100,main:{points:70},alternative:{points:92},strong:true,control:72};
 assert.equal(guideChoices(plan)[0],plan.alternative);
 for(const patch of [{strong:false},{control:95},{alternative:{points:89}}])assert.equal(guideChoices({...plan,...patch})[0],plan.main);
 assert.deepEqual(guideChoices(null),[]);
});
