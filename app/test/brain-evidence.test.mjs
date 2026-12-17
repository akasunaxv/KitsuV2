import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {EVIDENCE_SCHEMA,makeEvidence,mergeEvidence,saveEvidence,loadEvidence,brainEvidenceView,evidenceProfile} from '../src/brain-evidence.mjs';
import {buildKnowledgeGraph,rememberCampaign,readBrainTeams} from '../src/brain.mjs';
const blank=()=>({schema:EVIDENCE_SCHEMA,records:[]});
const fact=(value,patch='a')=>({kind:'native-definition',patch,source:'native-catalogue',subject:'card:1',predicate:'maxHp',value});
const battle=(extra={})=>({kind:'battle-observation',patch:'a',source:'server',mode:'arena',roster:'owned',team:[1,2,3],enemy:[4,5,6],event:'x',profile:'p',observedAt:1000,outcome:'win',...extra});
test('Brain excludes historical simulation, replay and global imaginary victories',()=>{
 for(const r of [{...battle(),kind:'simulation'},battle({source:'replay'}),battle({roster:'global'}),battle({team:[1,1,2]}),battle({outcome:'unknown'})])assert.equal(makeEvidence(r),null);
});
test('Brain deduplicates all events and refuses contradictory outcomes',()=>{
 const {store,report}=mergeEvidence(blank(),[battle(),battle(),battle({outcome:'lose'}),battle({event:'y'})]);
 assert.deepEqual(report,{accepted:2,duplicate:1,rejected:0,conflict:1});
 assert.equal(store.records.length,2);
 assert.ok(store.records.every(r=>!('event' in r)&&r.grade==='reported-not-validated'));
});
test('Patch, roster, profile and mode never leak evidence into each other',()=>{
 const {store}=mergeEvidence(blank(),[fact(100),fact(200,'b'),battle(),battle({event:'y',profile:'q'}),battle({event:'z',mode:'tower'})]);
 const q=(extra={})=>brainEvidenceView(store,{patch:'a',mode:'arena',profile:'p',...extra});
 assert.equal(q().observations,1);assert.equal(q().facts[0].value,100);
 assert.equal(q({patch:'b'}).observations,0);assert.equal(q({roster:'global'}).observations,0);
 assert.equal(q({mode:'campaign'}).observations,0);assert.equal(q({profile:null}).observations,0);
 assert.equal(q().prediction,null);assert.equal(q().learningReady,false);
});
test('Contradictions remain explicit, hypotheses cannot become native facts',()=>{
 const {store}=mergeEvidence(blank(),[fact(100),fact(200),{kind:'hypothesis',patch:'a',source:'manual',statement:'PV x3',mode:'arena'}]);
 const r=brainEvidenceView(store,{patch:'a',mode:'arena'});
 assert.equal(r.facts.length,0);assert.equal(r.contradictions.length,1);assert.equal(r.hypotheses.length,1);
});
test('Profile hash is stable across object key order but respects ordered slots',()=>{
 assert.equal(evidenceProfile({a:1,b:[2,3]}),evidenceProfile({b:[2,3],a:1}));
 assert.notEqual(evidenceProfile({b:[2,3]}),evidenceProfile({b:[3,2]}));
});
test('Brain writes independent local evidence, preserves old memory and rejects incompatible schema',()=>{
 const dir=mkdtempSync(join(tmpdir(),'brain-proof-'));
 try{
  const old=join(dir,'memory-owned.json');writeFileSync(old,JSON.stringify({schema:1,teams:{x:{ids:[1,2,3]}}}));
  assert.deepEqual(readBrainTeams(dir),[]);assert.equal(saveEvidence(dir,[battle()]).accepted,1);
  assert.equal(loadEvidence(dir).records.length,1);
  assert.equal(JSON.parse(readFileSync(old,'utf8')).schema,1);
  assert.equal(rememberCampaign(dir,{}, {modulesV2:{}}).stored,false);
  writeFileSync(join(dir,'evidence-v1.json'),'{"schema":999,"records":[]}');
  assert.throws(()=>saveEvidence(dir,[fact(2)]),/incompatible/);
  assert.equal(JSON.parse(readFileSync(join(dir,'evidence-v1.json'),'utf8')).schema,999);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test('Brain native graph restricts rarities and separates owned catalogue, without fake synergies',()=>{
 const G={CHAR_BY_ID:{1:{n:'A',appearanceRarity:'LR',series:'x'},2:{n:'B',appearanceRarity:'MR',series:'x'},3:{n:'C',appearanceRarity:'UR'},4:{n:'D',appearanceRarity:'LR-X'}},LINKS:[{name:'Lien',ids:[1,2],pct:10}]};
 const SAVE={owned:{1:1,2:0,3:1}};
 const report={modulesV2:{worlds:[{id:'a',cards:[{id:1},{id:2},{id:4}],points:99,attempts:100}]}};
 const global=buildKnowledgeGraph({G,SAVE,rosterMode:'global',report});
 const owned=buildKnowledgeGraph({G,SAVE,rosterMode:'owned',report});
 assert.deepEqual(global.cards.map(c=>c.id),[1,2,4]);assert.deepEqual(owned.cards.map(c=>c.id),[1]);
 assert.equal(global.teams.length,0);assert.equal(global.diagnostics.length,0);
 assert.ok(global.edges.filter(e=>['series','collective'].includes(e.type)).every(e=>e.causal===false&&e.weight===0));
});

test('Brain service imports native definitions and only fully documented server observations',async()=>{
 const {refreshBrain,journalEvidence}=await import('../src/brain-service.mjs');
 const dir=mkdtempSync(join(tmpdir(),'brain-service-'));
 const team=ids=>ids.map(cardId=>({cardId,level:99,stars:0,awakened:false,modules:[],selectedLinks:[]}));
 const row={id:'match',mode:'pvp',result:'win',resultSource:'server',captureQuality:'start',observedPvp:true,engineVersion:'a',gameVersion:'g',startedAt:1000,endedAt:1200,accountAwakening:1,transcendences:2,ownTeam:team([1,2,3]),enemyTeam:team([4,5,6])};
 try{
  const e=journalEvidence(row);assert.ok(e);
  assert.equal(journalEvidence({...row,resultSource:'replay'}),null);
  assert.equal(journalEvidence({...row,enemyTeam:team([4,5,6]).map(u=>({...u,modules:null}))}),null);
  const G={CHAR_BY_ID:{1:{n:'A',appearanceRarity:'LR',hp:100}}};
  const args={G,SAVE:{owned:{1:1}},patch:'a',roster:'owned',journal:[row],mode:'arena',profile:e.profile};
  const r=refreshBrain(dir,args);assert.equal(r.knowledge.observations,1);assert.equal(r.knowledge.prediction,null);
  assert.equal(r.knowledge.facts.find(f=>f.predicate==='declared:hp').value,100);
  assert.equal(refreshBrain(dir,args).report.accepted,0);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
