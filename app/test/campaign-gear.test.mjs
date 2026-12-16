import test from 'node:test';
import assert from 'node:assert/strict';
import {finishCampaign,allowed,coverageOrder,equippedVariants,optimizeEquipment,transfers,vacancy} from '../src/campaign.mjs';
import {equippedEngine} from '../src/equipment.mjs';

const G={
 gearSlots:awake=>awake?2:1,gearState:s=>s.gear,
 gearPlace:(items,eq,id,slot,uid,n)=>{
  if(slot>=n||items.at(-1).id==='blocked')return 'invalid';
  (eq[id]??=[]).push(uid);
 },
 gearTeamClash:({items})=>new Set(items.map(x=>x.id)).size!==items.length,
 teamPowerSum:()=>10,gearPower:({items})=>items.filter(x=>x.r===3).length,
 setupBattle:(_,t)=>t,
};
const a={id:'a',uid:1,r:1,lv:0},b={id:'b',uid:2,r:3,lv:0};
const team=[{id:1,awakened:true,g:[a]},{id:2,g:[b]},{id:3,g:[]}];

test('Le mode équipé conserve les modules simulés avec les deux choix de collectifs',()=>{
 const engine=equippedEngine(G,{gear:{items:[a,b],eq:{1:['1',2]}}},{kind:'equipped'},11);
 const bare=team.map(c=>({...c,g:[]}));
 const choices=equippedVariants(engine,bare,bare.map(c=>({...c,lk:['x']})),11);
 assert.equal(choices.length,2);
 for(const t of choices){
  assert.deepEqual(t[0].g,[a,b]);
  assert.deepEqual(engine.setupBattle(null,t),t);
 }
 assert.deepEqual(choices[1][0].lk,['x']);
 assert.deepEqual(bare[0].g,[]);
});

test('Les refus distinguent stock absent, vide, exemplaire utilisé, placement, conflit et puissance',()=>{
 const why=(options,synced=true)=>vacancy(G,team,team[2],options,11,'stock',synced);
 assert.match(why([],false),/absent/);
 assert.match(why([]),/vide/);
 assert.match(why([a]),/déjà utilisé/);
 assert.match(why([{...a,uid:3}]),/conflit/);
 assert.match(why([{id:'blocked'}]),/placement/);
 assert.match(why([{id:'c',r:3}]),/plafond/);
 assert.match(why([a,{id:'c',r:1}]),/légal possible/);
});

test('Échanges et déplacements conservent les exemplaires sans trou ni mutation',()=>{
 const out=transfers(team,c=>G.gearSlots(c.awakened),t=>allowed(G,t,11));
 assert.ok(out.some(t=>t[0].g[0]===b&&t[1].g[0]===a));
 assert.ok(out.some(t=>t[2].g[0]===a&&!t[0].g.length));
 for(const t of out)assert.deepEqual(t.flatMap(c=>c.g.map(x=>x.uid)).sort(),[1,2]);
 assert.deepEqual(team.map(c=>c.g),[[a],[b],[]]);
});

test('À égalité stricte, la validation conserve le remplissage sans sacrifier les résultats',()=>{
 const row={safe:1,points:63,wins:64,cycles:300};
 const bare={...row,t:team.map(c=>({...c,g:[]}))};
 assert.ok(coverageOrder({...row,t:team},bare)<0);
 assert.ok(coverageOrder({...row,t:team,cycles:301},bare)>0);
 assert.ok(coverageOrder({...row,t:team,points:62},bare)>0);
});

test('Un exemplaire déjà pris ne masque pas un doublon libre sur un grand stock',async()=>{
 const copies=Array.from({length:1000},(_,i)=>({...a,uid:i+1}));
 const r=await optimizeEquipment([{id:1,g:[a]},{id:2,g:[]}],copies,{
  slots:c=>c.id===1?0:1,valid:t=>t[1].g[0].uid!==1,
  evaluate:async ts=>ts.map(t=>({t})),compare:()=>0
 });
 assert.equal(r.tested,1);
 assert.equal(r.team[1].g[0].uid,2);
});

test('Le rapport équipé et le podium reproduisent les exemplaires réellement simulés',async()=>{
 const ids=[1,2,3],SAVE={owned:{1:1,2:1,3:1},gear:{items:[a,b],eq:{1:['1',2]}}};
 const engine=equippedEngine({...G,GEAR:[a,b],GEAR_RAR_NAME:['','A','B','C'],
  ALL_WORLDS:[{id:'w',fights:[{id:'f'}]}],
  CHAR_BY_ID:Object.fromEntries(ids.map(id=>[id,{n:String(id)}])),
  baseCardId:id=>id,linkPlan:()=>({kept:{},active:[]}),linkKey:x=>x,
  cardRarityForOwner:()=>({name:'LR'})},SAVE,{kind:'equipped'},11);
 const journal=new Map(),simulated=[];
 const result=await finishCampaign({G:engine,SAVE,carte:id=>({id,awakened:id===1}),cap:11,
  trios:[ids],paquets:[[{f:['f']}]],MONDES:[{id:'w',nom:'W'}],mondeDe:new Map([['f','w']]),
  pool:{runAll:jobs=>jobs.map(j=>{
   const t=engine.setupBattle(null,j.team);
   assert.deepEqual(t[0].g,[a,b]);
   if(j.seed===51000)simulated.push(t);
   return {points:j.count,wins:j.count,cycles:j.count,ko:0,late:0};
  })},WA:{},out:{},J:{get:k=>journal.get(k),set:(k,v)=>journal.set(k,v),flush:()=>{}},
  h53:String,log:()=>{},check:()=>{},request:{kind:'equipped',mode:'quick'}});
 const [world]=result.worlds;
 assert.equal(simulated.length,1);
 for(const cards of [world.cards,world.validatedPodium[0].cards,result.globalValidated[0].cards]){
  assert.deepEqual(cards.map(c=>c.gear.map(({id,r,lv,uid})=>({id,r,lv,uid}))),simulated[0].map(c=>c.g));
  assert.deepEqual(cards.map(c=>c.slots),[2,1,1]);
 }
});
