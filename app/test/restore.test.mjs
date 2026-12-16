import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {restoreGeneration} from '../src/restore.mjs';
function setup(t,mode){
 const dir=mkdtempSync(join(tmpdir(),'kv-restore-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 for(const sub of ['data','resultats'])mkdirSync(join(dir,sub));
 const version='engine',profile='player',date=123,key='test',modelKey='b'.repeat(64);
 const file=join(dir,'resultats',mode==='campaign'?'cauchemar3.json':'optimisation-'+mode+'.json');
 const bank=join(dir,'data','apprentissage-'+modelKey+'.json');
 const history=[{generation:1,pick:mode==='raid'?'safe':'skill',accepted:true},{generation:2,pick:'burst',accepted:false}];
 const tactics={active:'auto',generation:2,history},learned={active:0,generation:2,snapshots:[{generation:1,policy:{value:42},paths:[]}]};
 const podium=[{t:[{id:1},{id:2},{id:3}],score:.75}];
 const report={version,date,fingerprint:profile,opt:{mode},analysisKey:key,modelKey,podium,counters:podium,tactics,learned,
 modulesV2:{fingerprint:profile,worlds:[{id:'one',studies:[{...tactics,k:0,stamp:'sample'}]}]}};
 writeFileSync(file,JSON.stringify(report));
 writeFileSync(bank,JSON.stringify([{key,team:JSON.stringify(podium[0].t),mode,modelKey,tactics,learned}]));
 const load=f=>JSON.parse(readFileSync(f,'utf8'));
 const restore=(extra={},p=profile)=>restoreGeneration({version,profile:p,dir,request:{mode,key,date,generation:1,world:'one',k:0,stamp:'sample',...extra}});
 return {file,bank,load,restore,podium};
}
for(const mode of ['arena','tower','raid','campaign']){
 test('Restauration persistante sans modifier les scores · '+mode,t=>{
  const {file,bank,load,restore,podium}=setup(t,mode);
  const old=load(file),prior=load(bank);
  assert.throws(()=>restore({generation:2}));
  assert.throws(()=>restore({date:124}));
  assert.throws(()=>restore({},'autre'));
  assert.throws(()=>restore(mode==='campaign'?{stamp:'autre'}:{key:'autre'}));
  assert.deepEqual(load(file),old);assert.deepEqual(load(bank),prior);
  assert.equal(restore().generation,1);
  const current=load(file);
  assert.deepEqual(current.podium,podium);
  if(mode==='campaign'){
   assert.equal(current.modulesV2.worlds[0].studies[0].active,'skill');
   assert.deepEqual(load(bank),prior);
  }else{
   const kind=mode==='arena'?'learned':'tactics';
   assert.equal(current[kind].active,mode==='arena'?1:mode==='raid'?'safe':'skill');
   assert.deepEqual(current[kind],load(bank)[0][kind]);
   assert.throws(()=>restore());
  }
 });
}
test('Échec de la seconde écriture · retour de la banque à son état initial',t=>{
 const {file,bank,load,restore}=setup(t,'tower');
 const report=load(file),initial=load(bank);
 mkdirSync(file+'.restore-new');
 assert.throws(()=>restore());
 assert.deepEqual(load(bank),initial);assert.deepEqual(load(file),report);
});
