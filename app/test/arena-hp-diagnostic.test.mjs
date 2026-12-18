import test from 'node:test';
import assert from 'node:assert/strict';
import {arenaHpDiagnostic} from '../../moteur/lib/arena-hp-diagnostic.mjs';
import {mergeBattleRecords,battleJournalCoverage} from '../../moteur/lib/battle-journal.mjs';
const match=(mode,id,ratio=1,patch='e1')=>({
 id,mode,submode:mode==='pve'?'campaign':'arena',startedAt:mode==='pve'?1000:2000,
 engineVersion:patch,gameVersion:'g1',captureQuality:'start',accountAwakening:2,transcendences:9,observedPvp:mode==='pvp',
 ownTeam:[1,2,3].map(cardId=>({cardId,level:99,stars:5,awakened:false,modules:[{id:'m',slot:0,rarity:3,level:1}],
 selectedLinks:[],hpOutsideCombat:10000*cardId,hpOutsideSource:'native-team-setup-modules-links-bonuses',
 hpMaxAtStart:10000*cardId*ratio,hpStartSource:mode==='pvp'?'match-initial-key':'live-initial-state'})),
 enemyTeam:[{cardId:4}],result:'unknown'
});
test('Automatic diagnostic compares real initial HP and never certifies a multiplier',()=>{
 const report=arenaHpDiagnostic([match('pve','a'),match('pvp','b',2.7)]);
 assert.equal(report.verifiedMultiplier,null);
 assert.equal(report.patches[0].pairedMatches,1);
 assert.equal(report.patches[0].pvpToObservedPve.median,2.7);
 assert.equal(report.patches[0].pvpToReconstructedOutside.median,2.7);
});
test('Diagnostic does not pair across patches, different modules or account progression',()=>{
 const pve=match('pve','a'),pvp=match('pvp','b',3,'e2');
 assert.equal(arenaHpDiagnostic([pve,pvp]).patches.every(p=>p.pairedMatches===0),true);
 pvp.engineVersion='e1';pvp.ownTeam[0].modules[0].level=2;
 assert.equal(arenaHpDiagnostic([pve,pvp]).patches[0].pairedMatches,0);
 pvp.ownTeam[0].modules[0].level=1;pvp.accountAwakening=3;
 assert.equal(arenaHpDiagnostic([pve,pvp]).patches[0].pairedMatches,0);
});
test('Late snapshots, replay-only PvP and incomplete equipment are excluded',()=>{
 const late=match('pvp','late');late.captureQuality='first-observed';
 const replay=match('pvp','replay');replay.observedPvp=false;
 const unknown=match('pvp','unknown');unknown.ownTeam[0].hpStartSource=null;
 const gear=match('pvp','gear');gear.ownTeam[0].modules[0].level=null;
 const r=arenaHpDiagnostic([late,replay,unknown,gear]);
 assert.equal(r.patches.length,0);assert.equal(r.excluded.notInitial,1);
 assert.equal(r.excluded.untrustedInitial,2);assert.equal(r.excluded.incompleteConfiguration,1);
});
test('Journal sync exposes diagnostic and retains proven source fields when merging',()=>{
 const pve=match('pve','a'),pvp=match('pvp','b',3);
 const late={...pvp,captureQuality:'end-only',result:'win',resultSource:'server',ownTeam:pvp.ownTeam.map(u=>({...u,hpStartSource:null,hpMaxAtStart:null}))};
 const merged=mergeBattleRecords([pve,pvp],[late]);
 const r=battleJournalCoverage(merged).hpDiagnostic;
 assert.equal(r.patches[0].pairedMatches,1);assert.equal(r.verifiedMultiplier,null);
 assert.equal(merged.find(x=>x.id==='b').result,'win');
});
test('Observations are paired once only and distant fights cannot form a pair',()=>{
 const a=match('pve','a'),b=match('pvp','b',3),c=match('pvp','c',3),d=match('pve','d');d.startedAt=86400000*5;
 const r=arenaHpDiagnostic([a,b,c,d,b]);
 assert.equal(r.patches[0].pairedMatches,1);assert.equal(r.patches[0].eligiblePvp,2);assert.equal(r.excluded.duplicate,1);
});
