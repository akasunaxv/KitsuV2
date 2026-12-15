import test from 'node:test';
import assert from 'node:assert/strict';
import {profile,completion,allowed} from '../src/campaign.mjs';
test('Six difficultés, uniquement les combats existants à trois étoiles',()=>{
 const map=[{f:[['a',1,'A',0,63],['b',2,'B',1,32]]}];
 const stats=completion(map,{a:3,'a@h':2,'a@xn':3,'b@n':3,'b@x':3,event:3});
 assert.equal(stats.total,7);
 assert.equal(stats.done,3);
 assert.equal(stats.valides.extreme,1);
 assert.equal(stats.valides.campExtreme,1);
 assert.equal(completion(map).done,0);
});
test('Un résultat appartient à une sauvegarde et ignore son horodatage',()=>{
 const s={owned:{1:1},rb:{n:8}};
 assert.equal(profile(s),profile({...s,t:100}));
 for(const change of [{owned:{2:1}},{rb:{n:7}},{gear:{items:[1]}},{lv:{1:99}},{lk:[2]},{pve:{stars:{a:3}}}])
  assert.notEqual(profile(s),profile({...s,...change}));
});
test('Respect du plafond et des conflits de modules',()=>{
 const G={gearPlace:()=>false,gearSlots:()=>1,gearTeamClash:()=>false,teamPowerSum:()=>60,gearPower:()=>2};
 const t=[{id:1,g:[{id:'cloche'}]},{id:2},{id:3}];
 assert.equal(allowed(G,t,62),true);
 assert.equal(allowed(G,t,61),false);
 assert.equal(allowed({...G,gearTeamClash:()=>true},t,62),false);
});
test('Le compteur global reste indépendant des prévisions et des événements',()=>{
 const f=Array.from({length:2732},(_,i)=>['id'+i,i,'',0,63]);
 const stars=Object.fromEntries(f.flatMap(([id])=>[id,id+'@h']).slice(0,3845).map(k=>[k,3]));
 const {done,total}=completion([{f}],{...stars,event:3});
 assert.deepEqual([done,total,total-done],[3845,16392,12547]);
});
