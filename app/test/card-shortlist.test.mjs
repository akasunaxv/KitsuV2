import test from 'node:test';
import assert from 'node:assert/strict';
import {rankCardTargets,selectiveTargets,liveCardPools} from '../../moteur/lib/card-shortlist.mjs';
const card=(id,fields={})=>({id,carte:'C'+id,rarete:'MR',...fields});
const sig={version:'v',collection:'c',profile:'p',palier:1},stamp={...sig,nativePaired:true,reference:{source:'kitsuv2-auto'},inventoryKnown:true,searchRevision:4};
const open=new Map([[0,{serie:'Éclair',label:'Éclair',ids:new Set([1,2,3,7])}]]);
const current={...stamp,scope:'active-banners',bannieres:[{index:0,serie:'Éclair',rosterAvailable:true,cartes:[card(1,{gainPve:0,gainTour:0,gainRaid:0,gainPvp:13.7}),card(2,{possedee:true,duplicate:true,gainPve:9,gainPvp:-8}),card(3,{gainPvp:0}),card(4,{gainPvp:90})]}]};
const full={...stamp,coverage:{total:3,attempted:3},catalogue:{cartes:[card(7,{mesuree:true,gainRaid:30}),card(9,{mesuree:true,gainTour:36}),card(10,{rarete:'LR-X',projectionMesuree:true,projection:{gainPvp:15}})]}};
test('specialists survive weak aggregate; true zero/no data/sub-threshold cards never enter; hard cap, no false duplicate',()=>{
 const rows=rankCardTargets([...Array.from({length:10},(_,i)=>card(i,{gainPvp:i+4})),card(12,{gainPve:8,gainPvp:null}),card(13,{gainPve:3,gainPvp:0}),card(14,{gainTour:12}),card(15,{gainTour:20,gainPvp:7,banner:'One'}),card(15,{gainTour:20,gainPvp:7,banner:'Two'})]);
 assert.ok(rows.length>=10&&rows.length<=20);assert.deepEqual(rows.slice(0,3).map(x=>x.id),[9,8,7]);assert.equal(rows.find(x=>x.id===12).family,'PvE');assert.equal(rows.find(x=>x.id===15).family,'PvE + PvP');assert.deepEqual(rows.find(x=>x.id===15).banners,['One','Two']);assert.ok(!rows.some(x=>x.id===13||x.id===14));
});
test('actionable open cards vs owned/unowned catalogue; unmeasured roster and invalid catalogues cannot masquerade as recommendations',()=>{
 const go=(f=full,q=current,p=open)=>selectiveTargets({current:q,full:f,open:p,signature:sig});
 const s=go();assert.equal(s.ready,true);assert.equal(s.catalogueReady,true);
 assert.deepEqual(s.banners.map(x=>[x.id,x.family,x.possedee]),[[1,'PvP',false]]);
 assert.deepEqual(s.catalogue.map(x=>[x.id,x.projection]),[[10,true],[9,false]]);
 assert.equal(s.catalogue[1].score,9);
 assert.equal(go({...full,profile:'ancien'}).catalogueReady,false);assert.equal(go({...full,coverage:{total:4,attempted:3}}).catalogueReady,false);
 assert.equal(go(full,{...current,inventoryKnown:false}).ready,false);
 assert.deepEqual(go(full,current,new Map()).banners,[]);assert.equal(go(full,current,null).poolKnown,false);assert.deepEqual(go(full,current,null).banners,[]);
});
test('expired limited banners not inherited by a report opened later',()=>{
 const G={BANNERS:[{series:'Past',until:1}],CHAR_BY_ID:{}};
 assert.equal(liveCardPools(G,{},2).size,0);
});

test('current ownership including awakened aliases overrides an obsolete false possession flag; distinct outfits remain',()=>{
 const rows=rankCardTargets([card(99,{gainPvp:61}),card(198,{gainPve:58}),card(42,{gainPvp:19}),card(2,{possedee:true,gainPvp:69})],
   {base:id=>id===198?99:id,owned:id=>[99,198].includes(id)});
 assert.deepEqual(rows.map(x=>x.id),[42]);
});
test('coverage distinguishes zero measured gains from absent PvP and positive subthreshold watch candidates',()=>{
 const q={...current,modes:{arene:1},arenaPanelSize:12,bannieres:[{...current.bannieres[0],cartes:[card(1,{gainPvp:0,gainTour:8}),card(2,{gainPvp:null}),card(3,{possedee:true,gainPvp:23})]}]};
 const s=selectiveTargets({current:q,full:null,signature:sig,open});
 assert.deepEqual(s.arena,{reference:1,opponents:12,measured:1,candidates:2});assert.deepEqual(s.banners,[]);assert.deepEqual(s.watch.map(x=>x.id),[1]);
});
