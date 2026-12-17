import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const script=readFileSync(new URL('../../coach.user.js',import.meta.url),'utf8');
const start=script.indexOf('const officialArenaOutcome='),end=script.indexOf('const liveArenaFromApi =',start);
assert.ok(start>=0&&end>start);
const helpers=engine=>new Function('B',script.slice(start,end)+';return {officialArenaOutcome,replayArenaMatch};')(engine);
const fixture=()=>({id:'m',me:0,seed:1,units:[{key:'a',team:0,alive:true,spd:1},{key:'b',team:1,alive:true,spd:1}],actions:[{n:1,unit:'a',kind:'basic',target:'b'}],result:{winnerTeam:0}});
const mock={
 seeded:()=>()=>0,outcome:st=>st.units.some(x=>x.side==='enemy'&&x.alive)?null:'win',
 nextActor:st=>st.units[0],startTurn:()=>({skip:false}),legal:()=>true,needsTarget:()=>true,act:(_st,_actor,_kind,target)=>{target.alive=false;}
};
test('Arena replay retains the terminal state when there is no next actor',()=>{
 const {replayArenaMatch,officialArenaOutcome}=helpers(mock),match=fixture(),diag={};
 const x=replayArenaMatch(match,diag);assert.ok(x?.over);assert.equal(x.active,null);assert.equal(diag.replayStage,'ok');assert.equal(mock.outcome(x.st),'win');
 assert.equal(officialArenaOutcome(match),'win');assert.equal(officialArenaOutcome({...match,result:{winnerTeam:1}}),'lose');
 assert.equal(officialArenaOutcome({...match,result:{winner:'unknown'}}),null);
});
test('Arena replay refuses an action whose actor or target cannot be reconciled',()=>{
 const {replayArenaMatch}=helpers(mock);
 const m=fixture();m.actions[0].unit='wrong';assert.equal(replayArenaMatch(m,{}),null);
 const n=fixture();n.actions[0].target='wrong';assert.equal(replayArenaMatch(n,{}),null);
});
