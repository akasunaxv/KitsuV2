import test from 'node:test';
import assert from 'node:assert/strict';
import {coachFight,coachRoll,coachTeam,quickArena} from '../src/coach-engine.mjs';
test('Coach : le classement strict s’arrête au premier essai sans 3 étoiles',()=>{
 const G={BC:{allies:()=>[{alive:true},{alive:true},{alive:true}]},findFight:id=>id,setupBattle:(_,team,seed)=>({st:{seed}})};
 const auto=(_,st)=>({win:true,perfect:st.seed!==2});
 assert.deepEqual(coachFight(G,auto,{team:[],fights:['a'],seeds:[1,2,3],strict:true}),{n:2,win:2,s2:2,s3:1});
});
test('Conseil : mêmes graines pour les actions et K.O. du premier coup non oublié',()=>{
 const seeds=[],B={allies:s=>s.units.filter(u=>u.side==='ally'),seeded:s=>{seeds.push(s);return s},legal:()=>true,needsTarget:()=>false,act:()=>[{t:'ko',dst:{side:'ally'}}]};
 const G={BC:B},st=JSON.stringify({units:[{key:'a',side:'ally',alive:true,hp:1,maxHp:1},{key:'b',side:'ally',alive:true,hp:1,maxHp:1},{key:'c',side:'ally',alive:true,hp:1,maxHp:1}]});
 const r=coachRoll(G,()=>({win:true,perfect:true}),{st,key:'a',n:2,seed:10,cands:[{i:0,kind:'basic'},{i:1,kind:'rest'}]});
 assert.deepEqual(seeds,[10,7929,10,7929]);assert.ok(r.every(x=>x.n===2&&x.s3===0&&x.win===2));
});
test('Coach : inventaire absent jamais remplacé par des modules théoriques',()=>{
 const G={powerCap:()=>9,linkPlan:ids=>({kept:Object.fromEntries(ids.map(i=>[i,[]]))}),baseCardId:i=>i,gearSlots:()=>1,linkKey:x=>x};
 const t=coachTeam(G,{owned:{1:1,2:1,3:1}},[1,2,3].map(id=>({id,lv:99})),()=>true);
 assert.ok(t.every(c=>c.g.length===0));
 assert.throws(()=>coachTeam(G,{owned:{1:1}},t,()=>true),/non possédé/);
});
test('Arène rapide : duel natif, tirages indépendants et adversaire complet',async()=>{
 const ids=[1,2,3],G={CHAR_BY_ID:Object.fromEntries(ids.map(id=>[id,{n:String(id)}])),powerCap:()=>9,linkPlan:()=>({kept:{1:[],2:[],3:[]}}),baseCardId:i=>i,gearSlots:()=>1,linkKey:x=>x};
 const batches=[],args={G,save:{owned:{1:1,2:1,3:1}},ids:[4,5,6],inspect:()=>({cards:ids.map(id=>({id,level:99,power:1})),cap:9}),valid:()=>true,scenes:()=>[{team:[4,5,6]}],pool:{runAll:async jobs=>{batches.push(jobs);return jobs.map(j=>({n:j.seeds.length,win:j.seeds.length}))}}};
 const r=await quickArena(args);assert.equal(r.ranking[0].score,100);assert.equal(r.ranking[0].n,32);assert.equal(batches[0][0].type,'coachDuel');assert.ok(!batches[0][0].seeds.some(s=>batches[1][0].seeds.includes(s)));
 await assert.rejects(quickArena({...args,ids:[4]}),/trois cartes/);
});
