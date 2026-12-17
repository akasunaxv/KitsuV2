import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {mergeBattleRecords,battleJournalCoverage} from '../../moteur/lib/battle-journal.mjs';
import {ingestBattleJournal,journalEvidence,refreshBrain} from '../src/brain-service.mjs';
import {loadEvidence,brainEvidenceView} from '../src/brain-evidence.mjs';
const unit=cardId=>({cardId,level:99,stars:0,awakened:false,modules:[],selectedLinks:[]});
const row={id:'match',mode:'pvp',submode:'arena',fightId:'arena',observedPvp:true,engineVersion:'p',gameVersion:'g',accountAwakening:1,transcendences:2,startedAt:1000,endedAt:1200,captureQuality:'start',ownTeam:[1,2,3].map(unit),enemyTeam:[4,5,6].map(unit),result:'win',resultSource:'server'};
test('Coach journal and Brain evidence integration quarantines changed official outcomes persistently',()=>{
 const dir=mkdtempSync(join(tmpdir(),'brain-coach-'));
 try{
  const first=mergeBattleRecords([],[row]);const profile=journalEvidence(first[0]).profile;
  assert.equal(ingestBattleJournal(dir,first).accepted,1);
  assert.equal(ingestBattleJournal(dir,first).duplicate,1);
  const conflict=mergeBattleRecords(first,[{...row,result:'lose'}]);
  assert.equal(conflict[0].conflicting,true);
  assert.equal(battleJournalCoverage(conflict).conflicting,1);
  assert.equal(ingestBattleJournal(dir,conflict).conflict,1);
  const view=()=>brainEvidenceView(loadEvidence(dir),{patch:'p',roster:'owned',mode:'arena',profile});
  assert.equal(view().observations,0);assert.equal(view().quarantinedObservations,1);
  assert.equal(mergeBattleRecords(conflict,[row])[0].conflicting,true);
  ingestBattleJournal(dir,first);assert.equal(view().observations,0);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test('Incomplete or ambiguous Coach configurations cannot enter Brain',()=>{
 const first=mergeBattleRecords([],[row])[0];assert.ok(journalEvidence(first));
 assert.equal(journalEvidence({...first,endedAt:null}),null);
 assert.equal(journalEvidence({...first,ownTeam:[unit(1),unit(1),unit(3)]}),null);
 assert.equal(journalEvidence({...first,enemyTeam:[{...unit(4),modules:[{id:'m',slot:0,rarity:1,level:1},{id:'n',slot:0,rarity:1,level:1}]},unit(5),unit(6)]}),null);
 assert.notEqual(journalEvidence({...first,fightId:'other'}).profile,journalEvidence(first).profile);
});
test('Global graph cannot use the personal account even when supplied',()=>{
 const dir=mkdtempSync(join(tmpdir(),'brain-global-'));
 try{
  const G={CHAR_BY_ID:{1:{n:'A',appearanceRarity:'LR'}}};
  const r=refreshBrain(dir,{G,SAVE:{owned:{1:1},lv:{1:{l:99}},stars:{1:7}},patch:'p',roster:'global',journal:[row]});
  assert.equal(r.graph.cards[0].owned,false);assert.equal(r.graph.cards[0].level,null);assert.equal(r.graph.cards[0].stars,0);
  assert.equal(r.journalEligible,0);assert.equal(loadEvidence(dir).records.some(x=>x.kind==='battle-observation'),false);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test('Coach ingestion is attached to the existing sync route, and UI displays scoped PV diagnostics',()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
 const srv=read('../../moteur/serveur.mjs'),ui=read('../src/brain-dashboard.js');
 assert.ok(srv.includes('await storeBattleRecords(battleRecords)'));
 assert.ok(srv.includes("ingestBattleJournal(D('data','brain')"));
 assert.ok(srv.includes("r.engineVersion===patch"));
 assert.ok(ui.includes('renderCapture(data)'));assert.ok(ui.includes('Multiplicateur natif non confirmé'));
});
