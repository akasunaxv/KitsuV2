import test from 'node:test';
import assert from 'node:assert/strict';
import {price,paired,fits,choices,advise} from '../src/advisor.mjs';
import {openings,recommend} from '../src/opening.mjs';
const G={GEAR:[{id:'a',on:true},{id:'b',on:true}],GEAR_RAR_NAME:{},GEAR_RULES:{CRAFT:[300,1500,6000],BAG:2},gearLvMax:()=>2,gearUpCost:m=>200*(m.lv+1),gearUpFrags:m=>m.r===1?0:10};
const team=[0,1,2].map(id=>({id,g:[],slots:1}));
test('Fabrication, niveaux acquis et ressources absentes',()=>{
 assert.deepEqual(price(G,2,null,2),{craft:1500,shards:2100,frags:20});
 assert.deepEqual(price(G,2,1,2),{craft:0,shards:400,frags:10});
 assert.equal(fits(price(G,1,null,0),{shards:300}),true);
 assert.equal(fits(price(G,2,1,2),{shards:400}),false);
 assert.equal(fits(price(G,1,null,0),{}),false);
});
test('Stock au niveau existant, aucun achat forcé ni rétrogradation',()=>{
 const rows=[...choices(G,team,[{id:'a',uid:7,r:2,lv:1}],t=>!t[1].g.length)];
 assert.deepEqual(rows.filter(x=>x.item.id==='a'&&x.item.r===2&&x.i===0).map(x=>[x.item.lv,x.shards]),[[1,0],[2,400]]);
 assert.ok(rows.every(x=>x.i!==1));
});
test('Budget commun, sac et absence de double emploi',()=>{
 const valid=t=>new Set(t.flatMap(c=>c.g.map(x=>x.id))).size===t.flatMap(c=>c.g).length;
 function run(shards,stock=[],reverse=false){
  const gen=advise(G,team,stock,{shards,frags:0},valid,(t,n,seed)=>Array(n).fill(reverse&&seed===704?0:t.flatMap(c=>c.g).length),'tower');
  let r;do{r=gen.next()}while(!r.done);return r.value.plan;
 }
 assert.equal(run(299),null);assert.equal(run(300).actions.length,1);
 assert.equal(run(600).actions.length,2);
 assert.equal(run(600,[{},{}]),null);assert.equal(run(600,[],true),null);
});
test('Essais appariés et écart trop fragile',()=>{
 assert.equal(paired([1,0],[0,1]).positive,false);
 assert.equal(paired([0,1],[1,1]).better,1);
 assert.throws(()=>paired([1],[]));
});
test('Ouverture du duel, provocation, coût et suites simulées',()=>{
 const actor={id:1,alive:true,side:'ally'},foe={id:2,alive:true};
 const B={tauntOf:()=>[foe],foes:()=>[foe,{id:3,alive:true}],canPay:()=>true,canSkill:()=>false,canUlt:()=>false,needsTarget:(u,k)=>k!=='rest',nextActor:()=>actor,startTurn:()=>({}),autoGear:()=>null,outcome:()=>false,autoChoice:()=>({kind:'rest'}),act:(s,u,k,t)=>s.win=t===foe};
 assert.deepEqual(openings(B,{},actor).map(a=>a.target),[undefined,2]);
 const out=recommend(()=>({}),s=>s,B,6);
 assert.equal(out.trials,18);assert.equal(out.groups[0].actions[0].wins,6);
});
