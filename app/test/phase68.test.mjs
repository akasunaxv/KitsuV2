import test from 'node:test';
import assert from 'node:assert/strict';
import {fit} from '../src/learner.mjs';
import {mutations} from '../src/rescue.mjs';
import {regularity,partnerRoster,scopeLinks} from '../src/search.mjs';
import {fingerprint,lookup} from '../src/signature.mjs';

const G={baseCardId:id=>id===9?1:id,CHAR_BY_ID:{1:{r:'M'},2:{r:'M'},3:{r:'M'},9:{r:'M'}},
 linkPlan:ids=>({kept:{4:[ids.join()]}}),linkKey:x=>x};
test('Duel • seuil de soutien et différence appariée',()=>{
 const obs=Array.from({length:5},(_,i)=>({key:'s',action:'a',win:1,reference:+(i>1)}));
 assert.deepEqual(fit(obs.slice(0,4)),{});
 assert.deepEqual(fit(obs,{x:'b'}),{x:'b',s:'a'});
 obs[1].win=0;
 assert.deepEqual(fit(obs,{s:'b'}),{s:'b'});
});
test('Tour • borne atteinte par au moins 90 % des montées',()=>{
 const floors=[100,2,5,8,7,10,7,6,6,6];
 assert.equal(regularity(floors),5);
 assert.equal(regularity(floors.slice(0,9)),2);
 assert.equal(floors[0],100);
});
test('Raid • groupes incomplets et variantes de la même carte interdits',()=>{
 assert.deepEqual(partnerRoster(G,[0,0,0],2),[]);
 assert.deepEqual(partnerRoster(G,[1,2,3],2).map(c=>c.id),[1,2,3]);
 for(const ids of [[1,2,9],[1,0,2],[1,2,4],[1]])assert.throws(()=>partnerRoster(G,ids,2));
 assert.throws(()=>partnerRoster(G,[1,2,3],3));
});
test('Spécialistes • liens recalculés, plafond, emplacements et rééquipement',()=>{
 const team=[1,2,3].map(id=>({id,g:[id]}));
 const args=[G,team,[9,4],id=>({id}),t=>t[0].id!==4];
 const swaps=mutations(...args,1);
 assert.equal(swaps.length,1);
 assert.deepEqual(swaps[0][1],{id:4,g:[2],lk:['1,4,3']});
 assert.deepEqual(mutations(...args,2,t=>t.map(x=>({...x,g:[]})))[0][1].g,[]);
 assert.deepEqual(team[1],{id:2,g:[2]});
});
test('Collectifs • conserver les variantes et adversaires dans leur ordre',()=>{
 const original=[{ids:[2,3]},{ids:[1,3]},{ids:[4,5]}];
 const g={...G,LINKS:original.slice()},arr=g.LINKS;
 const restore=scopeLinks(g,[9,2]);
 assert.deepEqual(arr,original.slice(0,2));
 restore();assert.deepEqual(arr,original);
});
test('Reprise • invalider les résultats obsolètes',async()=>{
 const sig=(s={},engine=1,opt={})=>fingerprint(s,engine,opt,JSON.stringify);
 const result={signature:await sig()};
 assert.equal(lookup([result],await sig({t:15})),result);
 for(const args of [[{gear:{shards:1}}],[{owned:{1:1}}],[{rb:{n:2}}],[{},2],[{},1,{enemy:[1]}]])
  assert.equal(lookup([result],await sig(...args)),undefined);
});
