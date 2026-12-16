import test from 'node:test';
import assert from 'node:assert/strict';
import {finishCampaign} from '../src/campaign.mjs';
import {auto} from '../src/search.mjs';

test('Un rapport complet conserve le trio principal, le classement commun et les comparaisons appariées',async()=>{
 const ids=[1,2,3,4],teams=[[1,2,3],[2,3,4],[1,3,4],[1,2,4]];
 const worlds=[{id:'a',fights:[{id:'a1',t:'A1'},{id:'a2',t:'A2',boss:true}]},{id:'b',fights:[{id:'b1',t:'B1'},{id:'b2',t:'B2',boss:true}]}];
 const G={ALL_WORLDS:worlds,CHAR_BY_ID:Object.fromEntries(ids.map(id=>[id,{n:'Carte '+id,img:''}])),GEAR:[],
 gearState:()=>({items:[],eq:{}}),gearPlace:()=>false,gearSlots:()=>1,gearTeamClash:()=>false,teamPowerSum:()=>3,gearPower:()=>0,
 baseCardId:id=>id,linkPlan:()=>({kept:{},active:[]}),linkKey:x=>x,cardRarityForOwner:()=>({name:'LR'})};
 const cache=new Map(),calls=[];
 const args={G,SAVE:{owned:{1:1,2:1,3:1}},carte:id=>({id,lv:99,stars:0}),idsAll:ids,rosterMode:'global',legal:()=>true,cap:62,
 pool:{runAll:async jobs=>jobs.map(j=>{
  calls.push(j);
  const a=j.f.startsWith('a'),good=j.team.map(c=>c.id).join(',')===(a?'1,2,3':'2,3,4');
  const points=j.policy==='smart'?0:good?j.count:Math.floor(j.count/2);
  return {points,wins:j.count,ko:0,late:0,cycles:4*j.count};
 })},WA:{norm:[1]},paquets:[[{f:['a1','a2','b1','b2']}]],mondeDe:new Map([['a1','a'],['a2','a'],['b1','b'],['b2','b']]),
 MONDES:worlds.map(w=>({id:w.id,nom:w.id})),out:{trios:4,eligibleCount:4,meilleurs:{Moyenne:teams.map(ids=>({ids}))}},
 J:{get:k=>cache.get(k),set:(k,v)=>cache.set(k,v),flush:()=>{}},h53:x=>String(x),sigG:'fixture',version:'fixture',log:()=>{},check:async()=>{},
 request:{kind:'off',trials:64,mode:'quick',specialistsMinutes:0},trios:teams};
 const result=await finishCampaign(args);
 assert.equal(result.rosterMode,'global');
 assert.equal(result.worlds.length,2);
 for(const w of result.worlds){
  assert.equal(w.safe,2);
  assert.deepEqual(w.cards.map(c=>c.id),w.id==='a'?[1,2,3]:[2,3,4]);
  assert.deepEqual(w.cards,w.validatedPodium[0].cards);
  assert.equal(w.points,w.details.reduce((n,r)=>n+r.points,0));
 }
 assert.equal(result.globalSample,4);
 assert.equal(result.globalValidated[0].attempts,256);
 assert.equal(result.globalValidated[0].safe,2);
 assert.equal(result.comparisons.length,2);
 for(const w of result.comparisons){assert.equal(w.auto.points,128);assert.equal(w.smart.points,0)}
 const a=calls.filter(j=>j.seed===141000&&j.policy==='auto');
 const b=calls.filter(j=>j.seed===141000&&j.policy==='smart');
 assert.deepEqual(a.map(({f,team,count,seed})=>({f,team,count,seed})),b.map(({f,team,count,seed})=>({f,team,count,seed})));
 calls.length=0;const again=await finishCampaign(args);
 assert.equal(again.tests,0);assert.equal(calls.length,0);assert.equal(again.reused,result.tests+result.reused);
 assert.deepEqual(again.globalValidated,result.globalValidated);
});

test('Les deux politiques partagent la même boucle, les modules et la condition 3 étoiles',()=>{
 function run(choose){
  const u={side:'ally',alive:true},st={cycle:1,done:false},actions=[];
  const BC={outcome:s=>s.done?'win':null,nextActor:()=>u,startTurn:()=>({skip:false,ev:[]}),skipTurn:()=>{},autoGear:()=>({id:'gear'}),castGear:()=>{actions.push('gear');return []},autoChoice:()=>({kind:'basic'}),needsTarget:()=>false,act:(s,u,k)=>{actions.push(k);s.done=true;return []},allies:()=>[{alive:true},{alive:true},{alive:true}]};
  return {result:auto({BC},st,false,choose),actions};
 }
 const a=run(null),b=run(()=>({kind:'skill'}));
 assert.deepEqual(a.result,b.result);assert.equal(b.result.perfect,true);
 assert.deepEqual(a.actions,['gear','basic']);assert.deepEqual(b.actions,['gear','skill']);
});
