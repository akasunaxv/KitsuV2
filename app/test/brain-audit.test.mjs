import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createBrainAudit} from '../../moteur/lib/brain-audit.mjs';
test('Local audit scans downloaded assets in a bounded worker, never certifies a rule',async()=>{
 const root=mkdtempSync(join(tmpdir(),'brain-audit-'));
 const audit=createBrainAudit({engineRoot:root,timeoutMs:10000});
 try{
  mkdirSync(join(root,'v','assets'),{recursive:true});
  writeFileSync(join(root,'current.txt'),'v');
  writeFileSync(join(root,'v','manifest.json'),JSON.stringify({version:'v',dom:'game.js'}));
  writeFileSync(join(root,'v','assets','game.js'),'function arenaMatch(u){u.maxHp *= 2.7;}');
  const request={version:'v',patch:'game.js'};
  const initial=audit.status(request);assert.equal(initial.status,'scanning');
  assert.equal(audit.status(request),initial);
  let result=initial;
  for(let i=0;i<200&&result.status==='scanning';i++){await new Promise(r=>setTimeout(r,25));result=audit.status(request);}
  assert.equal(result.status,'source-candidates-only');
  assert.equal(result.assetsScanned,1);assert.ok(result.candidates>0);assert.equal(result.verifiedMultiplier,null);
  assert.equal('files' in result,false);
  audit.reset();assert.equal(audit.status(request).status,'scanning');
 }finally{audit.reset();rmSync(root,{recursive:true,force:true})}
});
