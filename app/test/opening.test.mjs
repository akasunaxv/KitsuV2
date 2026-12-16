import test from 'node:test';
import assert from 'node:assert/strict';
import {openings,recommend} from '../src/opening.mjs';

test('Ouverture du duel, provocation, coût et suites simulées',()=>{
 const actor={id:1,alive:true,side:'ally'},foe={id:2,alive:true};
 const B={tauntOf:()=>[foe],foes:()=>[foe,{id:3,alive:true}],canPay:()=>true,canSkill:()=>false,canUlt:()=>false,needsTarget:(u,k)=>k!=='rest',nextActor:()=>actor,startTurn:()=>({}),autoGear:()=>null,outcome:()=>false,autoChoice:()=>({kind:'rest'}),act:(s,u,k,t)=>s.win=t===foe};
 assert.deepEqual(openings(B,{},actor).map(a=>a.target),[undefined,2]);
 const out=recommend(()=>({}),s=>s,B,6);
 assert.equal(out.trials,18);assert.equal(out.groups[0].actions[0].wins,6);
});
