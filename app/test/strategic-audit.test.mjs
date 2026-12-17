import test from 'node:test';
import assert from 'node:assert/strict';
import {auditPredictions,weaknessReport,rankFarm,nativeFarm,nativeAwakenings,nativeModuleCost,budgetScenarios,calendar,regressionReport,diagnostic,transcendencePreview} from '../../moteur/lib/strategic-audit.mjs';
import {sampleInvocationTrios} from '../../moteur/lib/invocation.mjs';
test('Autocritique : échantillon de validation distinct, jamais promotion automatique',()=>{
 const rows=Array.from({length:100},(_,i)=>({version:'v',mode:'campaign',prediction:.9,win:i%2,t:i}));
 const a=auditPredictions(rows,'v')[0];
 assert.equal(a.n,100);assert.equal(a.experiment.train,70);assert.equal(a.experiment.test,30);
 assert.ok(a.experiment.corrected<a.experiment.baseline);assert.equal(a.experiment.applied,false);
 assert.equal(auditPredictions(rows,'old')[0].n,0);
});
test('Faiblesses : données manquantes distinguées des KO observés',()=>{
 const row={version:'v',mode:'campaign',fight:'A',team:[1,2,3],win:0,prediction:.9,final:{ko:2,enemies:1,turns:9}};
 const x=weaknessReport([row,{...row,final:null}],'v')[0];
 assert.equal(x.losses,2);assert.equal(x.details,1);assert.equal(x.ko,2);assert.equal(x.unexpected,2);
});
test('Farm : coût natif et budget, seulement combats déjà réussis',()=>{
 const G={ALL_WORLDS:[{id:'W',fights:[{id:'a',t:'A',cost:2,xp:80},{id:'b',cost:4,xp:200}]}],fightCost:f=>f.cost,fightXp:f=>f.xp};
 const x=nativeFarm(G,{pve:{stars:{a:3}}},0,7).rows;
 assert.equal(x.length,1);assert.equal(x[0].runs,3);assert.equal(x[0].xpPerEnergy,40);
 assert.equal(rankFarm([{energy:0,xp:999,cleared:true}]).length,0);
});
test('Éveil et modules : aucun coût inventé pour un moteur incomplet',()=>{
 const G={CHAR_BY_ID:{1:{n:'A'}},gearUpCost:()=>5,gearUpFrags:()=>2},S={owned:{1:1}};
 assert.equal(nativeAwakenings(G,S).available,false);
 assert.equal(nativeAwakenings(G,S,0,[{id:1,cost:8,balance:4,ready:false}]).rows[0].ready,false);
 assert.deepEqual(nativeModuleCost(G,{type:'upgrade',grade:1,from:0}),{shards:5,frags:2});
 assert.equal(nativeModuleCost(G,{type:'farm',grade:1,from:0}),null);
});
test('Budget : pas de double action incompatible ni de gain combiné inventé',()=>{
 const actions=[{key:'a',conflict:'card:1',cost:5,gains:{gainPvp:8}},{key:'b',conflict:'card:1',cost:4,gains:{gainPvp:7}},{key:'c',conflict:'card:2',cost:3,gains:{gainPvp:5}}];
 const x=budgetScenarios(actions,8,'pvp');
 assert.deepEqual(x.best.actions.map(a=>a.key),['a','c']);assert.equal(x.best.remaining,0);assert.equal(x.best.jointGain,null);
});
test('Calendrier et régressions : fenêtres et références strictes',()=>{
 assert.deepEqual(calendar({bannieres:[{serie:'A',fin:10},{serie:'B',fin:20}]},15).map(x=>x.name),['B']);
 const old={profile:'p',scenario:'s',modes:{campagne:.9,tour:200}};
 const cur={profile:'p',scenario:'s',modes:{campagne:.8,tour:195}};
 assert.equal(regressionReport(old,cur).changes.length,1);
 assert.equal(regressionReport(old,{...cur,scenario:'other'}).comparable,false);
 assert.equal(regressionReport({...old,scenario:null},{...cur,scenario:null}).comparable,false);
});
test('Diagnostic et transcendance : pas de progression garantie sans rapport suivant',()=>{
 const d=diagnostic({engine:'a',installed:'b',save:{owned:{1:1}},script:{trouve:false},invocation:{aRefaire:true},now:0});
 assert.ok(d.issues.length>=4);
 const p=transcendencePreview({powerCap:s=>10+s.rb.n},{rb:{n:2}},null);
 assert.equal(p.capAfter,13);assert.equal(p.ready,false);
});
test('Aperçu rapide : déterministe, légal, borné, sans doublons de formes',()=>{
 const ids=Array.from({length:40},(_,i)=>i+1),base=id=>id===40?1:id;
 const a=sampleInvocationTrios(ids,base,()=>true,1,30);
 assert.equal(a.length,30);
 assert.deepEqual(a,sampleInvocationTrios(ids,base,()=>true,1,30));
 assert.ok(a.every(t=>new Set(t.map(base)).size===3&&t[0]===1));
 assert.equal(new Set(a.map(t=>t.map(base).sort((a,b)=>a-b).join(','))).size,30);
});
