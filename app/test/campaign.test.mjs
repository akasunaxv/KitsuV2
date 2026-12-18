import test from 'node:test';
import assert from 'node:assert/strict';
import {profile,optimizationProfile,completion,allowed,lineupKey,distinctRank,validationSummary,optimizeEquipment,projectCampaign,finishCampaign} from '../src/campaign.mjs';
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
import {sampleWorld,summarize,spread} from '../src/campaign.mjs';
test('Un échantillon ne dépend pas du mélange et représente les boss et la fin',()=>{
 const list=Array.from({length:100},(_,i)=>i),meta=index=>({index,boss:index===99});
 const a=sampleWorld(list,meta,8);assert.ok(a.includes(99));assert.ok(a.some(i=>i>80&&i<99));assert.equal(new Set(a).size,8);
 assert.deepEqual(sampleWorld(list.reverse(),meta,8),a);
});
test('La moyenne et la couverture sont distinctes',()=>{
 const s=summarize([58,57].map(points=>({points,wins:62,late:2,ko:4,cycles:210})),64);
 assert.equal(s.safe,1);assert.equal(s.points,115);assert.equal(s.losses,4);assert.equal(s.attempts,128);
});
test('Des variantes de modules sur les mêmes cartes ne monopolisent pas la sélection',()=>{
 const rows=[1,1,1,1,2].map(id=>({t:[{id}]}));
 assert.equal(spread(rows,3)[1].t[0].id,2);
});
test('La campagne retrouve le bonus de palier manquant et conserve un export explicite',async()=>{
 const {eveilDe}=await import('../../moteur/lib/puissance.mjs');
 const G={CHAR_BY_ID:{1:{}},withAwOf:()=>[{aw:5}],cardIsAwakened:(s,id)=>s.lrx.includes(id)};
 const raw={owned:{1:1},rb:{n:8},lrx:[1]};
 assert.deepEqual(eveilDe(raw,G).champs(1),{aw:5,awakened:true});
 assert.equal(eveilDe({...raw,eveil:{aw:2}},G).aw,2);
});

test('Les compositions sont comparées par identité de carte, indépendamment de l’ordre et des formes',()=>{
 const a=[{id:3},{id:1},{id:2}],b=[{id:2},{id:3},{id:1}];
 assert.equal(lineupKey(a),lineupKey(b));
 assert.equal(lineupKey([{id:101},{id:2},{id:3}],id=>id===101?1:id),lineupKey([{id:1},{id:3},{id:2}]));
 assert.notEqual(lineupKey(a),lineupKey([{id:1},{id:2},{id:4}]));
});
test('Campagne : deux emplacements légaux sur une carte éveillée et exemplaires physiques uniques',()=>{
 const placed=[];
 const G={
  gearPlace:(items,eq,id,slot,uid,slots)=>{placed.push({slot,slots});return slot>=slots;},
  gearSlots:awakened=>awakened?2:1,
  gearTeamClash:()=>false,
  teamPowerSum:()=>3,
  gearPower:()=>3
 };
 const team=[{id:1,awakened:true,g:[{id:'m',uid:11},{id:'m',uid:12}]},{id:2,g:[]},{id:3,g:[]}];
 assert.equal(allowed(G,team,6),true);
 assert.deepEqual(placed.map(x=>[x.slot,x.slots]),[[0,2],[1,2]]);
 assert.equal(allowed(G,team.map((c,i)=>i===0?{...c,awakened:false}:c),6),false);
 assert.equal(allowed(G,team.map((c,i)=>i===0?{...c,g:[{id:'m',uid:11},{id:'m',uid:11}]}:c),6),false);
 assert.equal(allowed({...G,gearTeamClash:()=>true},team,6),false);
});

test('Une progression en Campagne ne vide pas le journal des autres modes',()=>{
 const s={owned:{1:1},rb:{n:8},gear:{items:[]},pve:{stars:{a:1}}};
 assert.equal(optimizationProfile(s),optimizationProfile({...s,pve:{stars:{a:3}}}));
 assert.notEqual(optimizationProfile(s),optimizationProfile({...s,gear:{items:[1]}}));
 assert.notEqual(optimizationProfile(s),optimizationProfile({...s,rb:{n:9}}));
});

test('Podium commun : couverture prioritaire, formes identiques dédoublonnées',()=>{
 const rows=[{t:[{id:1}],safe:2,points:100,wins:100,cycles:20},{t:[{id:11}],safe:3,points:95,wins:100,cycles:20},{t:[{id:2}],safe:2,points:99,wins:100,cycles:20}];
 assert.deepEqual(distinctRank(rows,10,id=>id===11?1:id).map(r=>r.t[0].id),[11,2]);
});
test('Les graphiques agrègent exactement les lignes de validation et leurs difficultés',()=>{
 const rows=[{f:'a',points:64,wins:64,ko:0,late:0,cycles:64},{f:'b',points:32,wins:40,ko:5,late:10,cycles:300}];
 const stats=validationSummary(rows,64,f=>({k:f==='a'?0:2,boss:f==='b'}));
 assert.equal(stats.safe,1);assert.equal(stats.attempts,128);assert.equal(stats.points,96);
 assert.equal(stats.bosses.points,32);assert.deepEqual(stats.byDifficulty.map(d=>d.k),[0,2]);
 assert.equal(stats.byDifficulty.reduce((n,d)=>n+d.points,0),stats.points);
});

test('L’optimisation de modules remplit les emplacements successifs sans créer de trous',async()=>{
 const team=[{id:1,awakened:true,g:[]},{id:2,g:[]},{id:3,g:[]}];
 const options=['a','b','c'].map(id=>({id,r:3,lv:5,uid:id}));
 const result=await optimizeEquipment(team,options,{
  slots:()=>3,
  valid:t=>{const ids=t.flatMap(c=>(c.g||[]).map(g=>g.uid));return new Set(ids).size===ids.length&&t.every(c=>(c.g||[]).length<=3)},
  evaluate:async variants=>variants.map(t=>({t,points:100,wins:100,safe:1,cycles:10})),
  compare:(a,b)=>b.points-a.points||b.wins-a.wins||a.cycles-b.cycles
 });
 assert.equal(result.team[0].g.length,3);
 assert.deepEqual(result.team[0].g.map(g=>g.id),['a','b','c']);
 assert.ok(result.tested>=3);
});
test('L’optimisation ne dépasse pas le nombre de modules légaux ni le plafond',async()=>{
 const team=[{id:1,g:[]},{id:2,g:[]},{id:3,g:[]}];
 const options=['a','b','c'].map(id=>({id,r:3,lv:5,uid:id}));
 const result=await optimizeEquipment(team,options,{
  slots:()=>4,
  valid:t=>t.reduce((n,c)=>n+(c.g||[]).length,0)<=2,
  evaluate:async variants=>variants.map(t=>({t,points:100,wins:100,safe:1,cycles:10})),
  compare:(a,b)=>b.points-a.points||b.wins-a.wins||a.cycles-b.cycles
 });
 assert.equal(result.team.reduce((n,c)=>n+c.g.length,0),2);
 assert.ok(result.team.every(c=>c.g.length<=2));
});
test('L’optimisation ne conserve pas un module qui dégrade le résultat',async()=>{
 const team=[{id:1,g:[]},{id:2,g:[]},{id:3,g:[]}];
 const result=await optimizeEquipment(team,[{id:'bad',r:3,lv:5,uid:1}],{
  slots:()=>2,valid:()=>true,
  evaluate:async variants=>variants.map(t=>({t,points:t[0].g.length?90:100,wins:100,safe:1,cycles:10})),
  compare:(a,b)=>b.points-a.points||b.wins-a.wins||a.cycles-b.cycles
 });
 assert.equal(result.team[0].g.length,0);
});

test('Le rapport de compatibilité est dérivé des résultats auto et ne promeut que les spécialistes confirmés',()=>{
 const cards=[1,2,3].map(id=>({id})),alt=[4,5,6].map(id=>({id}));
 const r=projectCampaign({difficultes:['normal'],modulesV2:{n:64,worlds:[{id:'w',cards,byDifficulty:[{k:0,alternatives:[alt]}],details:[
  {f:'a@n',k:0,points:40,alternative:{choice:0,points:64,strong:true,rescue:true}},
  {f:'b@n',k:0,points:57,alternative:{choice:0,points:64,strong:false,rescue:false}},
  {f:'c@n',k:0,points:58}]}]}});
 assert.equal(r.etages.source,'kitsuv2-auto');assert.equal(r.etages.conditionalLoadout,true);
 assert.deepEqual(r.etages.trios,[[1,2,3],[4,5,6]]);
 assert.deepEqual(r.etages.combats.map(x=>[x[2],x[3],x[6]]),[[1,100,1],[0,89,0],[0,90,0]]);
 assert.equal(r.etages.resume[0].troisEtoilesSur,2);
 assert.deepEqual(r.meilleurs,{});
});

test('Le parcours unifié ne demande que les jobs auto et reprend exactement ses simulations',async()=>{
 const ids=[1,2,3,4],trios=[[1,2,4],[1,3,4],[2,3,4],[1,2,3]];
 const G={GEAR:[],CHAR_BY_ID:Object.fromEntries(ids.map(id=>[id,{id,n:'Carte '+id}])),
  ALL_WORLDS:[{id:'w',fights:[{id:'a',t:'A',boss:true},{id:'b',t:'B',boss:false}]}],
  gearState:()=>({items:[],eq:{}}),gearSlots:()=>1,gearTeamClash:()=>false,teamPowerSum:()=>3,gearPower:()=>0,
  linkPlan:ids=>({kept:Object.fromEntries(ids.map(id=>[id,[]])),active:[]}),linkKey:x=>x.id,baseCardId:id=>id,
  cardRarityForOwner:()=>({name:'LR'}),findFight:f=>({id:f})};
 const cache=new Map(),J={get:k=>cache.get(k),set:(k,v)=>cache.set(k,v),flush:()=>{}};
 const {h53}=await import('../../moteur/lib/journal.mjs');
 let calls=0;
 const pool={runAll:async jobs=>{calls+=jobs.length;return jobs.map(j=>{
   assert.ok(['survey','v2auto'].includes(j.type));
   const good=!j.team.some(c=>c.id===4);
   return j.type==='survey'?[good?20000:0,0,2000]:{points:good?j.count:0,wins:j.count,ko:0,late:0,cycles:j.count*2};
 })}};
 const args={G,SAVE:{owned:{1:1,2:1,3:1,4:1}},carte:id=>({id,lv:99,stars:0}),idsAll:ids,legal:()=>true,cap:99,pool,WA:{},
  paquets:[[{f:['a@n','b@n']}]],mondeDe:new Map([['a@n','w'],['b@n','w']]),MONDES:[{id:'w',nom:'W'}],
  out:{trios:4,eligibleCount:4,niveaux:'99',raretes:['LR']},J,h53,sigG:'synthetic',version:'synthetic',log:()=>{},check:async()=>{},
  request:{kind:'off',mode:'quick',nativeSelection:true,practice:'reuse'},trios};
 const first=await finishCampaign(args),before=calls;
 assert.equal(first.scan.tested,4);assert.ok(first.tests>0);
 assert.deepEqual(first.worlds[0].cards.map(c=>c.id),[1,2,3]);assert.equal(first.worlds[0].safe,2);
 const second=await finishCampaign(args);
 assert.equal(calls,before);assert.equal(second.tests,0);assert.ok(second.reused>0);
 assert.deepEqual(second.worlds,first.worlds);
});

test('Le profil global large parcourt toutes les équipes légales, pas seulement la présélection',async()=>{
 const ids=[1,2,3,4],trios=[[1,2,3]];
 const G={GEAR:[],CHAR_BY_ID:Object.fromEntries(ids.map(id=>[id,{id,n:'Carte '+id}])),
  ALL_WORLDS:[{id:'w',fights:[{id:'a',t:'A',boss:true},{id:'b',t:'B',boss:false}]}],
  gearState:()=>({items:[],eq:{}}),gearSlots:()=>1,gearTeamClash:()=>false,teamPowerSum:()=>3,gearPower:()=>0,
  linkPlan:ids=>({kept:Object.fromEntries(ids.map(id=>[id,[]])),active:[]}),linkKey:x=>x.id,baseCardId:id=>id,
  cardRarityForOwner:()=>({name:'LR'}),findFight:f=>({id:f})};
 const cache=new Map(),J={get:k=>cache.get(k),set:(k,v)=>cache.set(k,v),flush:()=>{}};
 const {h53}=await import('../../moteur/lib/journal.mjs');
 const pool={runAll:async jobs=>jobs.map(j=>{
   const good=!j.team.some(c=>c.id===4);
   return j.type==='survey'?[good?20000:0,0,2000]:{points:good?j.count:0,wins:j.count,ko:0,late:0,cycles:j.count*2};
 })};
 const args={G,SAVE:{owned:{1:1,2:1,3:1,4:1}},carte:id=>({id,lv:99,stars:0}),idsAll:ids,legal:()=>true,cap:99,pool,WA:{},
  paquets:[[{f:['a@n','b@n']}]],mondeDe:new Map([['a@n','w'],['b@n','w']]),MONDES:[{id:'w',nom:'W'}],
  out:{trios:1,eligibleCount:4,niveaux:'99',raretes:['LR']},J,h53,sigG:'wide-synthetic',version:'synthetic',log:()=>{},check:async()=>{},
  request:{kind:'off',mode:'wide',nativeSelection:true,selectionLimited:false,practice:'reuse'},trios};
 const report=await finishCampaign(args);
 assert.equal(report.scan.tested,4);
 assert.equal(report.scan.total,4);
 assert.equal(report.scan.exhaustive,true);
});

test('Le profil limité reste explicitement non exhaustif même en mode large',async()=>{
 const ids=[1,2,3,4],trios=[[1,2,3]];
 const G={GEAR:[],CHAR_BY_ID:Object.fromEntries(ids.map(id=>[id,{id,n:'Carte '+id}])),
  ALL_WORLDS:[{id:'w',fights:[{id:'a',t:'A',boss:true},{id:'b',t:'B',boss:false}]}],
  gearState:()=>({items:[],eq:{}}),gearSlots:()=>1,gearTeamClash:()=>false,teamPowerSum:()=>3,gearPower:()=>0,
  linkPlan:ids=>({kept:Object.fromEntries(ids.map(id=>[id,[]])),active:[]}),linkKey:x=>x.id,baseCardId:id=>id,
  cardRarityForOwner:()=>({name:'LR'}),findFight:f=>({id:f})};
 const J={get:()=>null,set:()=>{},flush:()=>{}},h53=value=>String(value).length+':'+String(value).slice(0,32);
 const pool={runAll:async jobs=>jobs.map(j=>j.type==='survey'?[20000,0,2000]:{points:j.count,wins:j.count,ko:0,late:0,cycles:j.count*2})};
 const args={G,SAVE:{owned:{1:1,2:1,3:1,4:1}},carte:id=>({id,lv:99,stars:0}),idsAll:ids,legal:()=>true,cap:99,pool,WA:{},
  paquets:[[{f:['a@n','b@n']}]],mondeDe:new Map([['a@n','w'],['b@n','w']]),MONDES:[{id:'w',nom:'W'}],
  out:{trios:1,eligibleCount:4,niveaux:'99',raretes:['LR']},J,h53,sigG:'limited-synthetic',version:'synthetic',log:()=>{},check:async()=>{},
  request:{kind:'off',mode:'wide',nativeSelection:true,selectionLimited:true,practice:'reuse'},trios};
 const report=await finishCampaign(args);
 assert.equal(report.scan.tested,1);
 assert.equal(report.scan.exhaustive,false);
});
