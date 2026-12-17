import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {auditArenaHp,scanArenaHpAsset} from '../../moteur/audit-pvp-hp.mjs';
test('Native HP audit finds explicit PvP names and alternative factors without certifying any',()=>{
 const source='const PVP_HP_MULTIPLIER=2.5; function arena(u){u.maxHp*=PVP_HP_MULTIPLIER;u.hp=u.maxHp} function pve(u){u.maxHp*=3}';
 const result=scanArenaHpAsset(source,'game.js');
 assert.ok(result.matches.some(x=>x.kind==='explicit-pvp-hp-name'));
 assert.ok(result.matches.some(x=>x.match.includes('maxHp*=PVP_HP_MULTIPLIER')));
 assert.ok(result.matches.some(x=>x.match.includes('maxHp*=3')));
 assert.match(result.sha256,/^[a-f0-9]{64}$/);
});
test('Native HP audit scans only original current-patch JS assets and never claims verification',()=>{
 const root=mkdtempSync(join(tmpdir(),'kitsu-hp-'));
 try{
  writeFileSync(join(root,'current.txt'),'patch1');
  mkdirSync(join(root,'patch1','assets'),{recursive:true});
  writeFileSync(join(root,'patch1','manifest.json'),JSON.stringify({version:'patch1',dom:'native.js'}));
  writeFileSync(join(root,'patch1','assets','native.js'),'function pvp(u){u.maxHp*=2.5}');
  writeFileSync(join(root,'patch1','assets','native.memo.js'),'u.maxHp*=3');
  const r=auditArenaHp(root);
  assert.equal(r.assetsScanned,1);assert.equal(r.verifiedMultiplier,null);
  assert.equal(r.status,'source-candidates-only');
  assert.equal(r.files[0].file,'native.js');
 }finally{rmSync(root,{recursive:true,force:true});}
});
