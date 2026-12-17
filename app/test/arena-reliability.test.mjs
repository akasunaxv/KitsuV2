import test from 'node:test';
import assert from 'node:assert/strict';
import {worldCandidates,worldTrialPlan} from '../src/arena-world.mjs';
import {jointUpgradePlans} from '../src/arena-insights.mjs';
import {arenaContext,optimizationProfile} from '../src/campaign.mjs';
import {valid,auto} from '../src/search.mjs';

test('PvP screening balances both sides against the same opponent',()=>{
 const plans=Array.from({length:16},(_,i)=>worldTrialPlan(i,16,24));
 assert.equal(new Set(plans.map(x=>x.index)).size,8);
 for(let i=0;i<plans.length;i+=2){
  assert.equal(plans[i].index,plans[i+1].index);
  assert.equal(plans[i].swap,false);
  assert.equal(plans[i+1].swap,true);
  assert.equal(plans[i].reverse,plans[i+1].reverse);
 }
 const duel=Array.from({length:64},(_,i)=>worldTrialPlan(i,64,1,true));
 for(const swap of [true,false])for(const reverse of [true,false])assert.equal(duel.filter(x=>x.swap===swap&&x.reverse===reverse).length,16);
});
test('Bounded roster sampling keeps rare legal cheap-partner combinations',()=>{
 const cards=Array.from({length:30},(_,i)=>({id:i+1,base:i+1,power:i===0?90:i<3?5:70}));
 const legal=t=>t.reduce((s,c)=>s+c.power,0)<=100;
 const a=worldCandidates(cards,legal,4,0);
 assert.ok(a.some(t=>t.some(c=>c.id===1)));
 assert.ok(a.every(legal));
 assert.equal(new Set(a.map(t=>t.map(c=>c.id).join(','))).size,a.length);
 assert.deepEqual(a,worldCandidates(cards,legal,4,0));
});
test('Combined module plans apply two distinct physical upgrades, never estimate additive gain',()=>{
 const a={id:'a',stockId:1,lv:1},b={id:'b',stockId:2,lv:2};
 const t=[{id:1,g:[a]},{id:2,g:[b]},{id:3,g:[]}];
 const upgrades=[{id:1,slot:0,item:a,from:1,to:2,cost:{shards:4,frags:3},delta:.1},{id:2,slot:0,item:b,from:2,to:3,cost:{shards:6,frags:2},delta:.2}];
 const plans=jointUpgradePlans(t,[...upgrades,upgrades[0]],()=>true,{shards:10,frags:5});
 assert.equal(plans.length,1);
 assert.deepEqual(plans[0].cost,{shards:10,frags:5});
 assert.equal(plans[0].affordable,true);
 assert.equal(plans[0].t[0].g[0].lv,2);
 assert.equal(plans[0].t[1].g[0].lv,3);
 assert.equal(t[0].g[0].lv,1);
 assert.equal(plans[0].delta,undefined);
 assert.equal(jointUpgradePlans(t,upgrades,()=>true,{shards:9,frags:5})[0].affordable,false);
 assert.equal(jointUpgradePlans(t,upgrades,()=>true,{shards:10})[0].affordable,null);
 assert.deepEqual(jointUpgradePlans(t,upgrades,()=>false),[]);
 assert.deepEqual(jointUpgradePlans(t,[upgrades[0],{...upgrades[1],cost:{shards:null,frags:2}}],()=>true),[]);
});
test('PvP report context tracks protected teams without erasing the base collection identity',()=>{
 const a={owned:{1:1,2:1},pve:{team:[1,2,3]},gear:{items:[],eq:{}}};
 const b={...a,pve:{team:[2,3,4]}};
 assert.equal(optimizationProfile(a),optimizationProfile(b));
 assert.notEqual(arenaContext(a),arenaContext(b));
 assert.equal(arenaContext(a),arenaContext(structuredClone(a)));
});
test('Malformed trios and duplicate physical card IDs are rejected before engine calls',()=>{
 assert.equal(valid({},[{id:1,base:1},{id:2,base:2}],100,true),false);
 assert.equal(valid({},[{id:1,base:1},{id:1,base:2},{id:3,base:3}],100,true),false);
 assert.equal(valid({},[{id:1,base:1},{id:2,base:2},{id:3,base:3}],NaN,true),false);
});
test('No-actor unresolved simulation stops safely without declaring a win',()=>{
 const st={cycle:1};
 const B={outcome:()=>null,nextActor:()=>null,allies:()=>[]};
 const r=auto({BC:B},st,true);
 assert.equal(r.win,false);assert.equal(r.perfect,false);
});
