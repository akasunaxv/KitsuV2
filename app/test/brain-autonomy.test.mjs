import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {nativeSnapshot,diffSnapshots,recordNativeSnapshot,readPatchChange} from '../src/brain-patches.mjs';
import {answerBrain} from '../src/brain-assistant.mjs';
import {nativeDiagnosticPlans,defaultCampaignFight,runNativeSample} from '../src/brain-native.mjs';
import {runDiagnosticBatch,storeDiagnostic,readDiagnostic} from '../src/brain-diagnostic.mjs';
import {mergeEvidence,brainEvidenceView,EVIDENCE_SCHEMA} from '../src/brain-evidence.mjs';
const catalog=(patch='p',hp=100)=>({version:patch,rosterMode:'global',cards:[{id:1,name:'Étoile',rarity:'LR',base:1,stats:{hp},abilities:[]}],nodes:[{key:'card:1',kind:'card',name:'Étoile',rarity:'LR',abilities:[{name:'Garde',description:'Bouclier'}]}]});
const mechanics=patch=>({patch,roster:'global',modules:[],collectives:[]});
test('Patch snapshots detect changes and same-patch drift, preserve scope separation',()=>{
 const a=nativeSnapshot(catalog(),mechanics('p')),b=nativeSnapshot(catalog('q',200),mechanics('q'));
 assert.equal(diffSnapshots(a,b).changed,1);assert.equal(diffSnapshots(a,b).state,'new-patch');
 assert.equal(diffSnapshots(a,nativeSnapshot(catalog('p',200),mechanics('p'))).state,'same-patch-drift');
 assert.throws(()=>nativeSnapshot({...catalog(),rosterMode:'owned'},mechanics('p')),/global/);
 const dir=mkdtempSync(join(tmpdir(),'brain-patch-'));
 try{
  assert.equal(recordNativeSnapshot(dir,catalog(),mechanics('p')).state,'first');
  assert.equal(recordNativeSnapshot(dir,catalog('q',200),mechanics('q')).invalidates,true);
  assert.equal(recordNativeSnapshot(dir,catalog('q',200),mechanics('q')).previous,'p');
  assert.equal(readPatchChange(dir).changed,1);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test('Assistant retrieves known definitions, refuses strategic claims and contradictory facts',()=>{
 const graph=catalog(),motors={motors:[{mode:'arena',state:'unverified'}]};
 const ctx={graph,motors,mechanics:mechanics('p'),knowledge:{contradictions:[]}};
 assert.match(answerBrain('Passif de Étoile',ctx).answer,/Bouclier/);
 assert.equal(answerBrain('Meilleure bannière Étoile',ctx).kind,'blocked');
 assert.equal(answerBrain('Étoile',{...ctx,knowledge:{contradictions:[{subject:'card:1'}]}}).kind,'blocked');
 assert.match(answerBrain('patch',ctx).answer,/Patch actif : p/);
 assert.match(answerBrain('inconnu',ctx).answer,/ne trouve pas/);
});
test('Conflicting outcomes are quarantined even when original record is already stored',()=>{
 const x={kind:'battle-observation',patch:'p',source:'server',mode:'arena',roster:'owned',team:[1,2,3],enemy:[4,5,6],event:'id',profile:'a',observedAt:1000,outcome:'win'};
 const a=mergeEvidence({schema:EVIDENCE_SCHEMA,records:[]},[x]);
 const b=mergeEvidence(a.store,[{...x,outcome:'lose'}]);
 const view=brainEvidenceView(b.store,{patch:'p',mode:'arena',roster:'owned',profile:'a'});
 assert.equal(view.observations,0);assert.equal(view.quarantinedObservations,1);
 assert.equal(b.report.conflict,1);
 assert.equal(mergeEvidence(b.store,[x]).store.conflicts.length,1);
});
function nativeFixture(){
 const G={gearState:s=>s.gear,linkPlan:()=>({kept:{1:['l'],2:[],3:[]}}),linkKey:x=>x,powerCap:()=>64,findFight:id=>['a@n','b@n'].includes(id)?{id}:null,
 ALL_WORLDS:[{fights:[{id:'a'},{id:'b'}]}],setupBattle:(fight,team,seed)=>({st:{fight,team,seed}})};
 const save={owned:{1:1,2:1,3:1},pve:{team:[1,2,3],stars:{'a@n':3,'b@n':2}},gear:{items:[{uid:'x',id:'m',r:1,lv:1},{uid:'y',id:'n',r:1,lv:1}],eq:{1:['x'],2:['y']}}};
 const adapters={rosterCards:()=>[1,2,3].map(id=>({id,lv:99,stars:0,awakened:false,aw:0,base:id,slots:1})),valid:(g,t)=>t.length===3&&t.every(c=>c.g.length<=1)};
 return {G,save,adapters};
}
test('Native planner targets synchronized incomplete fights and does not fabricate enemy scenarios',()=>{
 const {G,save,adapters}=nativeFixture();
 assert.equal(defaultCampaignFight(G,save),'b@n');
 const x=nativeDiagnosticPlans(G,save,{patch:'p',mode:'campaign',scenario:{fight:'b@n'},adapters});
 assert.equal(x.plans.length,2);assert.equal(x.plans[0].kind,'module');assert.equal(x.plans[1].kind,'collective');assert.ok(x.interaction);
 assert.equal(runNativeSample(G,{}, {config:x.plans[0].control,seed:1,mode:'campaign'},{valid:adapters.valid,auto:(g,st)=>({perfect:st.fight.id==='b@n'})}),1);
 assert.throws(()=>nativeDiagnosticPlans(G,{...save,team:[1,2,3]},{patch:'p',mode:'arena',scenario:{},adapters}),/adverse/);
});
test('Native diagnostic batch deduplicates exact configurations, refuses invalid output and stays outside learning',async()=>{
 const {G,save,adapters}=nativeFixture(),spec=nativeDiagnosticPlans(G,save,{patch:'p',mode:'campaign',scenario:{fight:'b@n'},adapters});
 const r=await runDiagnosticBatch(spec,{validate:()=>true,runAll:async jobs=>jobs.map(j=>j.config.team.reduce((n,c)=>n+c.g.length+c.lk.length,0))});
 assert.ok(r.samples<=256);assert.ok(r.samples<256);assert.equal(r.results.length,2);assert.ok(r.interaction);assert.equal(r.eligibleForLearning,false);
 await assert.rejects(runDiagnosticBatch(spec,{validate:()=>true,runAll:async()=>[]}),/incomplet/);
 await assert.rejects(runDiagnosticBatch(spec,{validate:()=>true,runAll:async()=>[],maxSamples:1}),/Budget/);
 const dir=mkdtempSync(join(tmpdir(),'brain-diag-'));
 try{
  storeDiagnostic(dir,{patch:'p',profile:'a',mode:'campaign',result:r});
  assert.equal(readDiagnostic(dir,{patch:'p',profile:'a',mode:'campaign'}).result.samples,r.samples);
  assert.equal(readDiagnostic(dir,{patch:'q',profile:'a',mode:'campaign'}),null);
  assert.equal(readDiagnostic(dir,{patch:'p',profile:'b',mode:'campaign'}),null);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test('Autonomy modules are connected to the packaged local UI and worker, no external model',()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),'utf8'),prepare=read('../src/prepare.cjs'),server=read('../../moteur/serveur.mjs'),ui=read('../src/brain-dashboard.js');
 assert.ok(prepare.includes('brainNativeSample'));
 for(const f of ['brain-patches.mjs','brain-native.mjs','brain-assistant.mjs','brain-diagnostic.mjs'])assert.ok(prepare.includes(f));
 assert.ok(server.includes("u.pathname === '/api/brain/diagnostic'"));
 assert.ok(server.includes('answerBrain(question.slice'));
 assert.ok(ui.includes("api('/api/brain/diagnostic'"));
 assert.ok(ui.includes('JARVIS · assistant local'));
 assert.doesNotThrow(()=>new Function('el','button','api',ui));
});

test('Same-patch drift invalidates older motor results and diagnostics',async()=>{
 const {motorProvenance,inspectMotor}=await import('../src/brain-motors.mjs');
 const ctx={mode:'campaign',roster:'owned',patch:'p',engineVersion:'v',profile:'a'};
 const report={version:'v',rosterMode:'owned',brainProvenance:motorProvenance({...ctx,createdAt:100})};
 const drift={patch:'p',state:'same-patch-drift',observedAt:200};
 assert.equal(inspectMotor(report,{...ctx,patchChange:drift}).state,'stale');
 assert.equal(inspectMotor({...report,brainProvenance:{...report.brainProvenance,createdAt:300}},{...ctx,patchChange:drift}).state,'unverified');
 const dir=mkdtempSync(join(tmpdir(),'brain-drift-'));
 try{
  const d=storeDiagnostic(dir,{patch:'p',profile:'a',mode:'campaign',result:{eligibleForLearning:false}});
  assert.equal(readDiagnostic(dir,{patch:'p',profile:'a',mode:'campaign',patchChange:{...drift,observedAt:d.date+1}}),null);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
