import test from 'node:test';
import assert from 'node:assert/strict';
import {farmDays,protect,choices} from '../src/advisor.mjs';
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
test('Historique compatible conservé entre versions du conseiller',()=>{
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
test('Conserver le calcul si seul le rendement de farm change',async()=>{
 const sig=(n,x)=>fingerprint({gear:{shards:n}},['v'],{advice:true,rates:{shards:x}},JSON.stringify);
 const a=await sig(1,2),b=await sig(1,8);
 assert.deepEqual(a,b);assert.ok(compatible(a,b));
 assert.ok(!compatible(a,await sig(2,2)));assert.ok(!compatible(a,{...a,engine:['v2']}));
});
test('Transfert vers une autre équipe • retrait réel et refus des pertes',()=>{
 const main=[{id:2,g:[{uid:7}]}],donor=[{id:1,g:[{uid:7},{uid:8}]}];
 const out=protect(main,donor,[{owner:1}],()=>true,t=>{
  assert.deepEqual(t[0].g,[{uid:8}]);return {delta:-.1};
 },'arena');
 assert.ok(out.blocked);assert.equal(donor[0].g.length,2);
 assert.ok(protect(main,[],[{owner:1}]).blocked);
 assert.equal(protect(main,donor,[],()=>true,()=>({delta:0})).blocked,false);
});
test('Trio partagé • conserver les modules du personnage commun',()=>{
 const x=protect([{id:1,g:[{uid:7}]}],[{id:1,g:[]}],[],()=>true,t=>{
  assert.equal(t[0].g[0].uid,7);return {delta:.1};
 });
 assert.equal(x.blocked,false);
});
test('Stock • préférer un exemplaire libre au transfert',()=>{
 const g={GEAR:[{id:'m',on:true}],gearLvMax:()=>0,GEAR_RULES:{CRAFT:[1,1,1]},GEAR_RAR_NAME:{}};
 const items=[1,2].map(uid=>({uid,r:1,id:'m',lv:0}));
 const x=choices(g,[{slots:1,g:[]}],items,()=>true,{99:[1]}).next().value;
 assert.equal(x.item.uid,2);
});
test('Farm simultané, budget inconnu et solde suffisant',()=>{
 const cost={shards:21,frags:6},balance={shards:1,frags:1};
 assert.equal(farmDays(cost,balance,{shards:10,frags:2}),3);
 assert.equal(farmDays(cost,balance,{}),null);assert.equal(farmDays(cost,{}),null);
 assert.equal(farmDays(cost,cost),0);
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

test('Le conseiller explore chaque emplacement disponible et respecte le validateur propre au mode',()=>{
 const G={GEAR:[{id:'a',on:true},{id:'b',on:true}],gearLvMax:()=>0,GEAR_RULES:{CRAFT:[1,1,1]},GEAR_RAR_NAME:{1:'Rare'}};
 const team=[{id:1,slots:2,g:[{id:'a',r:1,lv:0,uid:1}]}];
 const stock=[{id:'a',r:1,lv:0,uid:1},{id:'a',r:1,lv:0,uid:2},{id:'b',r:1,lv:0,uid:3}];
 const permissive=[...choices(G,team,stock,()=>true)];
 assert.ok(permissive.some(a=>a.slot===1&&a.item.id==='a'&&a.item.uid===2));
 assert.ok(permissive.every(a=>a.slot<2));
 assert.ok(permissive.every(a=>a.item.uid!==1||a.slot===0));
 const restrictive=[...choices(G,team,stock,t=>new Set(t[0].g.map(m=>m.id)).size===t[0].g.length)];
 assert.ok(!restrictive.some(a=>a.slot===1&&a.item.id==='a'));
 assert.ok(restrictive.some(a=>a.slot===1&&a.item.id==='b'));
 const single=[...choices(G,[{id:1,slots:1,g:[{id:'a',r:1,lv:0,uid:1}]}],stock,()=>true)];
 assert.ok(single.every(a=>a.slot===0));
});
