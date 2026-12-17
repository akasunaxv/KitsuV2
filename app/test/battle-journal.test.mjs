import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeBattleRecord,mergeBattleRecords,battleJournalCoverage} from '../../moteur/lib/battle-journal.mjs';

const unit=(cardId,side='ally')=>({
 cardId,name:'Gojo',rarity:'LR',level:99,stars:7,awakened:false,
 modules:[{id:'amulet',slot:0,name:'Amulette',description:'Bonus de PV',rarity:3,level:12,uid:'private-instance-id'}],
 passives:[{id:'passive-a',name:'Passive A',description:'Effet passif'}],collectives:[{id:'link-a',name:'Link A',description:'Bonus collectif',cardIds:[1,2,3],selected:true}],selectedLinks:['link-a'],
 hpOutsideCombat:24000,hpOutsideSolo:21000,hpMaxAtStart:63000,hpMaxAtCapture:63000,hpAtCapture:63000,atkAtStart:5000,defAtStart:4000,spdAtStart:300,
 effects:['shield'],side
});
const record=(id='pvp:1')=>({
 id,mode:'pvp',submode:'ranked',fightId:'arena',engineVersion:'engine-1',gameVersion:'game-1',
 startedAt:1000,endedAt:1200,durationMs:200,captureQuality:'start',cycleAtCapture:1,actionsAtCapture:0,
 ownTeam:[unit(1),unit(2),unit(3)],enemyTeam:[unit(4,'enemy'),unit(5,'enemy'),unit(6,'enemy')],
 result:'win',resultSource:'server',replayResult:'win',turns:8,ownKnockouts:0,enemyKnockouts:3,actionCount:18,
 token:'must-not-persist',cookie:'must-not-persist',authorization:'must-not-persist',headers:{Authorization:'must-not-persist'},playerId:'must-not-persist'
});
test('Battle journal keeps only allow-listed gameplay fields and drops credentials/identity',()=>{
 const row=normalizeBattleRecord(record());
 assert.ok(row);
 const serialized=JSON.stringify(row);
 for(const secret of ['must-not-persist','authorization','cookie','token','playerId','uid'])assert.equal(serialized.includes(secret),false);
 assert.equal(row.ownTeam[0].hpOutsideCombat,24000);
 assert.equal(row.ownTeam[0].hpOutsideSolo,21000);
 assert.equal(row.ownTeam[0].hpMaxAtStart,63000);
 assert.equal(row.ownTeam[0].hpMaxAtCapture,63000);
 assert.equal(row.ownTeam[0].modules[0].id,'amulet');
 assert.equal(row.ownTeam[0].modules[0].slot,0);
 assert.equal(row.ownTeam[0].passives[0].id,'passive-a');
 assert.equal(row.ownTeam[0].modules[0].level,12);
 assert.equal(row.ownTeam[0].modules[0].description,'Bonus de PV');
 assert.equal(row.ownTeam[0].passives[0].description,'Effet passif');
 assert.equal(row.ownTeam[0].collectives[0].description,'Bonus collectif');
 assert.equal(row.ownTeam[0].collectives[0].selected,true);
 assert.equal(row.ownTeam[0].collectives[0].id,'link-a');
});
test('Battle journal rejects incomplete/invalid records and deduplicates by local id',()=>{
 assert.equal(normalizeBattleRecord({...record(),mode:'unknown'}),null);
 assert.equal(normalizeBattleRecord({...record(),ownTeam:[]}),null);
 const rows=mergeBattleRecords([record('a')],[record('a'),record('b')]);
 assert.equal(rows.length,2);
 assert.equal(rows[0].id,'a');
});
test('First-observed snapshots never promote captured max HP to initial max HP',()=>{
 const x=record();x.captureQuality='first-observed';x.ownTeam[0].hpMaxAtStart=null;x.ownTeam[0].hpMaxAtCapture=63000;
 const row=normalizeBattleRecord(x);
 assert.equal(row.captureQuality,'first-observed');
 assert.equal(row.ownTeam[0].hpMaxAtStart,null);
 assert.equal(row.ownTeam[0].hpMaxAtCapture,63000);
});
test('Battle journal retention keeps the newest records under its configured count limit',()=>{
 const old=Array.from({length:5},(_,i)=>({...record('row-'+i),startedAt:1000+i}));
 const rows=mergeBattleRecords(old,[],2);
 assert.deepEqual(rows.map(x=>x.id),['row-3','row-4']);
});
test('Coverage reports missing metadata instead of inventing it',()=>{
 const x=record();x.enemyTeam[0].level=null;x.enemyTeam[0].stars=null;x.enemyTeam[0].modules=null;x.enemyTeam[0].passives=null;x.enemyTeam[0].collectives=null;x.enemyTeam[0].selectedLinks=null;x.enemyTeam[0].hpOutsideCombat=null;x.enemyTeam[0].hpMaxAtStart=null;x.enemyTeam[0].hpMaxAtCapture=null;x.enemyTeam[0].hpAtCapture=null;x.enemyTeam[0].atkAtStart=null;x.enemyTeam[0].defAtStart=null;x.enemyTeam[0].spdAtStart=null;
 const c=battleJournalCoverage([x]);
 assert.equal(c.records,1);
 assert.equal(c.pvp,1);
 assert.equal(c.pve,0);
 assert.equal(c.completed,1);
 assert.equal(c.start,1);
 assert.equal(c.units,6);
 assert.equal(c.levels,5);
 assert.equal(c.stars,5);
 assert.equal(c.modules,5);
 assert.equal(c.passives,5);
 assert.equal(c.collectives,5);
 assert.equal(c.selectedLinks,5);
 assert.equal(c.hpOutsideCombat,5);
 assert.equal(c.hpOutsideSolo,6);
 assert.equal(c.hpMaxAtStart,5);
 assert.equal(c.hpMaxAtCapture,5);
 assert.equal(c.hpAtCapture,5);
 assert.equal(c.atkAtStart,5);
 assert.equal(c.defAtStart,5);
 assert.equal(c.spdAtStart,5);
 assert.equal(normalizeBattleRecord(x).dataCoverage.collectives,5);
});


test('Late provisional retry cannot erase a completed battle or its initial snapshot',()=>{
 const final=record();
 const provisional={...record(),result:'unknown',resultSource:'unknown',endedAt:null,turns:null,actionCount:0};
 provisional.captureQuality='first-observed';
 provisional.ownTeam[0].hpMaxAtStart=null;
 const [row]=mergeBattleRecords([final],[provisional]);
 assert.equal(row.result,'win');
 assert.equal(row.resultSource,'server');
 assert.equal(row.turns,8);
 assert.equal(row.captureQuality,'start');
 assert.equal(row.ownTeam[0].hpMaxAtStart,63000);
});
test('Authoritative result upgrades replay without replacing a better initial snapshot',()=>{
 const replay={...record(),result:'lose',resultSource:'replay'};
 const official={...record(),captureQuality:'end-only',result:'win',resultSource:'server'};
 official.ownTeam[0].hpMaxAtStart=null;
 const [row]=mergeBattleRecords([replay],[official]);
 assert.equal(row.result,'win');
 assert.equal(row.resultSource,'server');
 assert.equal(row.captureQuality,'start');
 assert.equal(row.ownTeam[0].hpMaxAtStart,63000);
 assert.equal(row.dataCoverage.hpMaxAtStart,6);
 assert.equal(mergeBattleRecords([row],[replay])[0].result,'win');
});
test('Interrupted battle keeps end timestamp but a late provisional retry cannot erase it',()=>{
 const pending={...record(),result:'unknown',resultSource:'unknown',endedAt:null,durationMs:null};
 const interrupted={...pending,endedAt:1200,durationMs:200};
 const [row]=mergeBattleRecords([pending],[interrupted,pending]);
 assert.equal(row.result,'unknown');
 assert.equal(row.endedAt,1200);
 assert.equal(row.durationMs,200);
});
test('Records with conflicting identity are not combined',()=>{
 const [row]=mergeBattleRecords([record()],[{...record(),mode:'pve',result:'lose'}]);
 assert.equal(row.mode,'pvp');
 assert.equal(row.result,'win');
});
