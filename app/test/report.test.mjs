import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {compare,storeReport} from '../src/report.mjs';
function sample(points,seed=10){
 return {version:'test',date:'2026-01-01',modulesV2:{n:100,manifest:{validationSeed:seed},worlds:[{total:1,safe:Number(points>=90),points}]}};
}
test('Comparaison refusée si les tirages diffèrent',()=>{
 assert.deepEqual(compare(sample(80),sample(90,11)).changed,['validationSeed']);
 assert.equal(compare(sample(80),sample(90)).delta,1);
});
test('Rapport précédent conservé et écriture invalide sans perte',()=>{
 const dir=mkdtempSync(join(tmpdir(),'kv-test-')),path=join(dir,'report.json');
 try{
  storeReport(path,sample(80));storeReport(path,sample(90));
  assert.deepEqual(JSON.parse(readFileSync(path+'.previous')),sample(80));
  assert.throws(()=>storeReport(path,{big:1n}));
  assert.equal(JSON.parse(readFileSync(path)).modulesV2.comparison.deltaPct,10);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
