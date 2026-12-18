import test from 'node:test';
import assert from 'node:assert/strict';
import {journalSummary,journalEvidence} from '../src/brain-service.mjs';
import {mergeEvidence,EVIDENCE_SCHEMA} from '../src/brain-evidence.mjs';
const unit=cardId=>({cardId,level:99,stars:0,awakened:false,modules:[],selectedLinks:[]});
const row={id:'match-a',engineVersion:'current',gameVersion:'v1',mode:'pve',submode:'campaign',fightId:'a',
 ownTeam:[1,2,3].map(unit),enemyTeam:[4,5,6].map(unit),result:'win',resultSource:'server',captureQuality:'start',
 accountAwakening:0,transcendences:0,startedAt:10,endedAt:15};
test('Brain ne recompte ni un doublon ni un combat en conflit ni les anciens patchs',()=>{
 const rows=[row,row,{...row,engineVersion:'old'},{...row,id:'incomplete',captureQuality:'end'},
  {...row,id:'conflict'},{...row,id:'conflict',result:'lose'}];
 const {store}=mergeEvidence({schema:EVIDENCE_SCHEMA,records:[],conflicts:[]},rows.map(journalEvidence).filter(Boolean));
 assert.deepEqual(journalSummary(rows,'current',store),{eligible:1,incomplete:1,conflicts:2,duplicates:1,otherPatch:1});
 assert.equal(journalSummary([rows[4]],'current',store).eligible,0);
});
