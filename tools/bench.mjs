// Public, reproducible benchmark. Requires the validated assets in a dedicated directory.
// The original player save is never read, copied or uploaded.
import {createHash} from 'node:crypto';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
if(!process.argv[2])throw Error('Indique le répertoire des ressources validées');
const source=resolve(process.argv[2]);
const mode=process.argv[4]||'quick';assert.ok(['wide','quick'].includes(mode));
const batch=Number(process.argv[3]||12);
assert.ok([12,48].includes(batch));
const data=mkdtempSync(join(tmpdir(),'kv-bench-'));
try{
 const pins=JSON.parse(readFileSync(join(root,'app/src/pins.json')));
 const files=Object.keys(pins),dom=files.find(f=>f.startsWith('clock-')),version=dom.slice(6,-3);
 const dir=join(data,'engine',version);
 mkdirSync(join(dir,'assets'),{recursive:true});mkdirSync(join(data,'data'));
 for(const f of files){
  const bytes=readFileSync(join(source,f));assert.equal(createHash('sha256').update(bytes).digest('hex'),pins[f]);
  writeFileSync(join(dir,'assets',f),bytes);
 }
 writeFileSync(join(dir,'package.json'),'{"type":"module"}');
 writeFileSync(join(dir,'manifest.json'),JSON.stringify({version,dom,files}));
 writeFileSync(join(data,'engine/current.txt'),version);
 const ids=[11,12,13,14,17,27,28,31,71,80,86,417,9002104,9002106,9800137];
 const map=f=>Object.fromEntries(ids.map(i=>[i,f()]));
 writeFileSync(join(data,'data','sauvegarde.json'),JSON.stringify({owned:map(()=>1),lv:map(()=>({l:99})),rb:{n:8},eveil:{aw:0,cartes:[]},gear:{items:[{id:'cloche',r:3,lv:5,uid:1}],eq:{9800137:[1]}}}));
 function run(){
 const start=Date.now();
 const child=spawnSync(process.execPath,['cauchemar3.mjs','--fils','3','--max-combats',String(batch),'--sans-diagnostic','--sans-collectifs','--sans-plancher','--budget-specialistes','0','--sans-partage'],{cwd:join(root,'moteur'),env:{...process.env,KITSU_DATA:data,KITSU_GEAR:JSON.stringify({kind:'equipped',trials:64,mode}),KITSU_GEAR_RB:''},encoding:'utf8'});
 if(child.status!==0)throw Error(child.stderr.slice(-500));
 const r=JSON.parse(readFileSync(join(data,'resultats/cauchemar3.json'))),m=r.modulesV2;
 const sum=k=>m.worlds.reduce((n,w)=>n+w[k],0);
 assert.equal(sum('total'),batch*6);assert.equal(r.trios,455);
 assert.equal(sum('attempts'),batch*6*64);
 assert.ok(r.entonnoir[0]<=48);
 for(const w of m.worlds){
  assert.ok(w.robust<=w.safe&&w.safe<=w.total);
  assert.equal(w.details.length,w.total);
  for(const d of w.details)assert.ok(d.points<=d.wins&&d.wins<=64&&d.interval.length===2);
 }
 console.log({version,ms:Date.now()-start,peakKiB:m.peakKiB,tests:m.tests,reused:m.reused,safe:sum('safe'),points:sum('points')});
 console.log('Empreinte',createHash('sha256').update(JSON.stringify(m.worlds)).digest('hex'));
 return m;
 }
 const a=run(),b=run();
 if(mode==='wide'){assert.equal(a.scan.tested,455);assert.equal(a.scan.tests,455*a.scan.fights.length);assert.equal(b.scan.reused,a.scan.tests);assert.deepEqual(a.scan.leaders,b.scan.leaders)}
 assert.equal(b.tests,0);assert.deepEqual(a.worlds,b.worlds);
}finally{rmSync(data,{recursive:true,force:true})}
