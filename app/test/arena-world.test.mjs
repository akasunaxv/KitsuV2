import test from 'node:test';
import assert from 'node:assert/strict';
import {worldArenaProfile,worldArenaCards,worldCandidates,worldCombinationCount,wilson,worldSummary,worldReferenceCompositions,worldTrialPlan,worldFixedBatches} from '../src/arena-world.mjs';
import {gearVariants} from '../src/arena-insights.mjs';
import {inspect,scenes,duel,ARENA_RULES} from '../src/search.mjs';

const G={CHAR_BY_ID:{
  1:{n:'MR',r:'M',appearanceRarity:'MR'},
  2:{n:'LR-X',r:'M',awakenX:true},
  3:{n:'LR',r:'M'},
  4:{n:'UR',r:'L'},
  5:{n:'UR-X',r:'L',awakenX:true},
  6:{n:'SSR',r:'E'},
  7:{n:'SSR-X',r:'E',awakenX:true},
  8:{n:'R',r:'C'},
  9:{n:'Prototype',r:'M',prototype:true}
},baseCardId:id=>id,gearSlots:awakened=>awakened?2:1,cardPower:()=>10};
test('World Arena includes only MR, LR-X and LR from the global catalogue',()=>{
 const cards=worldArenaCards(G);
 assert.deepEqual(cards.map(c=>c.id),[1,2,3]);
 assert.deepEqual(cards.map(c=>c.rarity),['MR','LR-X','LR']);
 assert.equal(cards[1].lv,100);
 assert.equal(cards[1].slots,2);
 assert.ok(cards.every(c=>c.stars===0&&c.aw===0&&!('owned' in c)));
 assert.deepEqual(worldArenaProfile().owned,{});
 assert.equal(worldArenaProfile().rb.n,9);
});
test('Global Arena cards and manual opponent picker both enforce MR, LR-X and LR',()=>{
 const engine={...G,GEAR:[],GEAR_RULES:{CRAFT:{}},powerCap:()=>64,gearLvMax:()=>1,gearUpCost:()=>0,gearUpFrags:()=>0,WORLDS:[],RAIDS:[]};
 const result=inspect(engine,{owned:{}},{mode:'arena',roster:'global'});
 assert.deepEqual(result.cards.map(c=>c.id),[1,2,3]);
 assert.deepEqual(result.opponents.map(c=>c.id),[1,2,3]);
 assert.throws(()=>scenes(engine,{mode:'arena',roster:'global',enemy:[4,1,2],enemyStats:[{},{},{}],enemyGear:['','',''],cap:64}),/MR, LR-X ou LR/);
});
test('World Arena module variants can fill the second legal LR-X slot',()=>{
 const cards=worldArenaCards(G);
 const team=[
  {...cards[0],g:[]},
  {...cards[1],g:[{id:'module-a',r:3,lv:5,name:'Module A'}]},
  {...cards[2],g:[]}
 ];
 const items=[{id:'module-a',r:3,lv:5,name:'Module A'},{id:'module-b',r:3,lv:5,name:'Module B'}];
 const variants=gearVariants(team,items,t=>t.every(c=>c.g.length<=c.slots),{limit:32});
 assert.ok(variants.some(v=>v.t.find(c=>c.id===2).g.length===2));
 assert.ok(variants.every(v=>v.t.filter(c=>c.slots===1).every(c=>c.g.length<=1)));
});
test('World Arena uses dynamic card anchors and injects no named reference team',()=>{
 const cards=[
  {id:1,name:'Card A',power:100,seriesKey:'series-a'},
  {id:2,name:'Card B',power:90,seriesKey:'series-b'},
  {id:3,name:'Card C',power:80,seriesKey:'series-a'},
  {id:4,name:'Card D',power:70,seriesKey:'series-c'},
  {id:5,name:'Card E',power:60,seriesKey:'series-d'}
 ];
 const result=worldReferenceCompositions(cards);
 assert.deepEqual(result.teams,[]);
 assert.deepEqual(result.groups,[]);
 assert.ok(result.anchors.includes(1));
 assert.ok(result.anchors.includes(2));
 assert.ok(result.anchors.includes(4));
 assert.ok(result.anchors.includes(5));
 assert.ok(result.anchorNames.every(name=>cards.some(c=>c.name===name)));
});
test('World Arena reference profile is isolated and repeatable',()=>{
 const local=worldArenaProfile();
 local.owned[1]=7;local.eveil.aw=5;local.rb.n=0;
 assert.deepEqual(worldArenaProfile(),{owned:{},lv:{},stars:{},lk:{},rb:{n:9},eveil:{aw:0,cartes:[]}});
});
test('Bounded deterministic sampling includes every card with a sampled legal partner set',()=>{
 const cards=worldArenaCards(G),legal=t=>t.length===3&&new Set(t.map(c=>c.base)).size===3&&t.reduce((a,c)=>a+c.power,0)<=64;
 const a=worldCandidates(cards,legal,8),b=worldCandidates(cards,legal,8);
 assert.deepEqual(a,b);assert.ok(a.every(legal));
 assert.equal(new Set(a.flatMap(t=>t.map(c=>c.id))).size,cards.length);
 assert.equal(new Set(a.map(t=>t.map(c=>c.id).join(','))).size,a.length);
 assert.deepEqual(worldCandidates(cards,()=>false),[]);
});
test('Unresolved matches are not reported as losses or guaranteed victories',()=>{
 const summary=worldSummary([{n:100,points:75,unresolved:5},{n:100,points:20,unresolved:1}]);
 assert.equal(summary.n,200);assert.equal(summary.wins,95);assert.equal(summary.losses,99);
 assert.equal(summary.unresolved,6);assert.equal(summary.duelsWon,1);
 assert.ok(summary.interval[0]<95/200&&summary.interval[1]>95/200);
 assert.ok(wilson(100,100)[0]<1);
 assert.equal(wilson(0,0),null);
});


test('World Arena reports raw combinations separately from bounded legal candidates',()=>{
 assert.equal(worldCombinationCount(0),0);
 assert.equal(worldCombinationCount(2),0);
 assert.equal(worldCombinationCount(5),10);
 assert.equal(worldCombinationCount(7579),72529142829);
 assert.equal(worldCombinationCount(-1),null);
 const cards=Array.from({length:8},(_,i)=>({id:i+1,base:i+1,power:i+1}));
 const diagnostics={};
 const rows=worldCandidates(cards,t=>t.reduce((sum,c)=>sum+c.power,0)<=12,4,0,{diagnostics});
 assert.ok(rows.length>0);
 assert.equal(diagnostics.legalCandidates,rows.length);
 assert.equal(diagnostics.uniqueCandidatesExamined,diagnostics.legalCandidates+diagnostics.rejectedByRules);
 assert.ok(diagnostics.uniqueCandidatesExamined<=worldCombinationCount(cards.length));
 assert.ok(diagnostics.duplicateProposals>=0);
});

test('World Arena counts real duels separately from exact cached duel results',()=>{
 const cache=new Map(),team=[{id:1},{id:2},{id:3}],enemy=[{id:4},{id:5},{id:6}];
 let calls=0;
 const evaluate=()=>{calls++;return {win:1,unresolved:0,fast:1,hp:1,turns:5};};
 const first=worldFixedBatches(team,enemy,33,7,evaluate,cache);
 assert.equal(first.newTrials,33);assert.equal(first.reusedTrials,0);assert.equal(calls,33);
 const second=worldFixedBatches(team,enemy,33,7,evaluate,cache);
 assert.equal(second.newTrials,0);assert.equal(second.reusedTrials,33);assert.equal(calls,33);
 assert.equal(second.wins,33);assert.equal(second.n,33);
});

test('World Arena raw trio count uses combinations of three distinct card IDs',()=>{
 assert.equal(worldCombinationCount(0),0);
 assert.equal(worldCombinationCount(2),0);
 assert.equal(worldCombinationCount(3),1);
 assert.equal(worldCombinationCount(7579),72529142829);
 assert.equal(worldCombinationCount(-1),null);
});
test('World Arena trial planning covers the opponent panel and balances sides',()=>{
 const n=128,field=24,plan=Array.from({length:n},(_,i)=>worldTrialPlan(i,n,field,false));
 assert.deepEqual(new Set(plan.map(x=>x.index)),new Set(Array.from({length:field},(_,i)=>i)));
 for(let i=0;i<n;i+=2){
  assert.equal(plan[i].index,plan[i+1].index);
  assert.equal(plan[i].swap,false);
  assert.equal(plan[i+1].swap,true);
  assert.equal(plan[i].reverse,plan[i+1].reverse);
 }
 assert.equal(plan.filter(x=>x.swap).length,n/2);
});
test('World Arena explicit duels alternate sides and unit order',()=>{
 const plan=Array.from({length:16},(_,i)=>worldTrialPlan(i,16,24,true));
 assert.ok(plan.every(x=>x.index===0));
 for(let i=0;i<16;i++){
  assert.equal(plan[i].swap,i%2===1);
  assert.equal(plan[i].reverse,Math.floor(i/2)%2===1);
 }
});
test('World Arena cache keys isolate different teams, opponents and seed offsets',()=>{
 const cache=new Map(),team=[{id:1},{id:2},{id:3}],enemy=[{id:4},{id:5},{id:6}];
 let calls=0;
 const evaluate=()=>{calls++;return {win:1,unresolved:0,fast:1,hp:1,turns:5};};
 const first=worldFixedBatches(team,enemy,17,7,evaluate,cache);
 const same=worldFixedBatches(team,enemy,17,7,evaluate,cache);
 const otherTeam=worldFixedBatches([{id:1},{id:2},{id:7}],enemy,17,7,evaluate,cache);
 const otherEnemy=worldFixedBatches(team,[{id:4},{id:5},{id:8}],17,7,evaluate,cache);
 const otherOffset=worldFixedBatches(team,enemy,17,8,evaluate,cache);
 assert.equal(first.newTrials,17);
 assert.equal(same.newTrials,0);assert.equal(same.reusedTrials,17);
 assert.equal(otherTeam.newTrials,17);
 assert.equal(otherEnemy.newTrials,17);
 assert.equal(otherOffset.newTrials,17);
 assert.equal(calls,68);
});
test('World Arena rejects duplicate base variants unless explicitly allowed',()=>{
 const cards=[{id:1,base:10,power:10},{id:2,base:10,power:9},{id:3,base:30,power:8}],strictDiagnostics={},openDiagnostics={};
 const strict=worldCandidates(cards,()=>true,4,0,{diagnostics:strictDiagnostics});
 const permissive=worldCandidates(cards,()=>true,4,0,{allowVariantDuplicates:true,diagnostics:openDiagnostics});
 assert.equal(strict.length,0);
 assert.equal(strictDiagnostics.rejectedDuplicateBase,1);
 assert.equal(strictDiagnostics.uniqueCandidatesExamined,1);
 assert.ok(permissive.some(t=>t.map(c=>c.id).join(',')==='1,2,3'));
 assert.equal(openDiagnostics.legalCandidates,1);
});

test('Arena HP multiplier is centralized, explicitly unverified, and applied before links/modules',()=>{
 assert.deepEqual(ARENA_RULES,{hpMultiplier:3,hpMultiplierStage:'before-links-and-modules',verifiedAgainstLiveGame:false,source:'inherited-6.12.9'});
 const calls=[];
 const B={
  ally(base){return {...base};},
  create({allies,enemies}){return {units:[...allies,...enemies]};},
  seeded(seed){return seed;}
 };
 const G={
  BC:B,
  CHAR_BY_ID:Object.fromEntries([1,2,3,4,5,6].map(id=>[id,{id}])),
  allyBase(){return {maxHp:100,hp:100};},
  withLk(u){calls.push(['links',u.maxHp]);u.maxHp+=10;},
  gearUp(u){calls.push(['gear',u.maxHp]);u.maxHp+=5;},
  applyBonuses(team){calls.push(['bonus',team[0].maxHp]);for(const u of team){u.maxHp+=20;u.hp=u.maxHp;}}
 };
 const team=[1,2,3].map(id=>({id,lv:99,stars:0,lk:[],aw:0,awakened:false,g:[]}));
 const enemy=[4,5,6].map(id=>({id,lv:99,stars:0,lk:[],aw:0,awakened:false,g:[]}));
 const state=duel(G,team,enemy,7,false);
 assert.equal(calls[0][0],'links');assert.equal(calls[0][1],300);
 assert.equal(calls[6][0],'gear');assert.equal(calls[6][1],310);
 assert.equal(calls[12][0],'bonus');assert.equal(calls[12][1],315);
 assert.ok(state.units.every(u=>u.maxHp===335&&u.hp===335));
});
