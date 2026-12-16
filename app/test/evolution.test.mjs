import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {move,train,traits,shortlist} from '../src/tactics.mjs';
import {queue} from '../src/queue.mjs';
import {fingerprint} from '../src/signature.mjs';
import updater from '../src/updater.cjs';
import fast from '../src/fast.cjs';
import {fightGuide} from '../src/report.mjs';
const team=[{id:1,g:[{id:'m',r:2,lv:1}]},{id:2,lk:['A']},{id:3}];
function run(mode,evaluate,previous){
 const job=train({mode,team,evaluate,previous});
 for(let r=job.next();;r=job.next())if(r.done)return r.value;
}
test('Évaluation indépendante et conservation de la stratégie gagnante',()=>{
 for(const mode of ['tower','campaign','nightmare','raid']){
  const fit=new Set(),hold=new Set(),winner=mode==='raid'?'safe':'skill';
  const one=run(mode,(r,s,i,v)=>{(v?hold:fit).add(s);return +(r===winner)});
  assert.equal(one.active,winner);
  assert.equal([...hold].some(s=>fit.has(s)),false);
  assert.equal(hold.size,mode==='tower'?32:192);
  const two=run(mode,(r,s,i,v)=>v?+(r===winner):+(r!==winner),one);
  assert.equal(two.active,winner);assert.equal(two.record.accepted,false);
  assert.equal(two.history.length,2);
 }
});
test('Une victoire uniquement en entraînement ne promeut rien',()=>{
 const t=run('campaign',(r,s,i,v)=>+(!v&&r==='skill'));
 assert.equal(t.active,'auto');
 assert.equal(shortlist('campaign',traits(team),t.history,2).length,4);
 assert.equal(shortlist('campaign',['unseen'],t.history,2).length,6);
 assert.throws(()=>run('raid',()=>NaN));
});
test('La provocation prime sur les PV et les ennemis conservent leurs décisions',()=>{
 const forced={alive:true,hp:80},other={alive:true,hp:1};
 const B={tauntOf:()=>[forced],foes:()=>[other,forced],needsTarget:()=>true};
 const normal={kind:'basic',target:other};
 assert.equal(move(B,{}, {side:'ally'},normal,'finish').target,forced);
 assert.equal(move(B,{}, {side:'enemy'},normal,'finish'),normal);
});
test('Réordonner les analyses conserve les paramètres, reprise dans le bon ordre',()=>{
 const jobs=[];let saved;
 const config={read:()=>saved,save:x=>{saved=x},busy:()=>false,profile:()=>1,start:(a,o)=>jobs.push([a,o])};
 const a=queue(config),options={options:{mode:'raid',trials:128}};
 a.command({op:'add',action:'bench'});a.command({op:'add',action:'optimisationV2',options});
 a.command({op:'move',index:1,to:0});
 assert.throws(()=>a.command({op:'move',index:1,to:2}));
 const b=queue(config);b.command({op:'run'});b.finish(0,false);
 assert.deepEqual(jobs,[['optimisationV2',options],['bench',{}]]);
});
test('Le modèle manuel ne change pas la signature des scores auto',async()=>{
 const sig=opt=>fingerprint({},'test',opt,JSON.stringify);
 assert.deepEqual(await sig({mode:'tower'}),await sig({mode:'tower',practice:true}));
 assert.notDeepEqual(await sig({mode:'tower'}),await sig({mode:'raid'}));
 assert.equal(fast.specialize('autre version'),'autre version');
});
test('Le Coach sépare les conseils manuels du taux de réussite auto',()=>{
 const cards=team.map(c=>({...c,lv:99,gear:[]}));
 const w={studies:[{active:'skill',k:1,label:'Technique'}],cards,details:[{f:'test',k:1,points:40}]};
 const r={version:'v',modulesV2:{worlds:[w],fingerprint:'p',n:64}};
 const plan=fightGuide(r,'test','p','v');
 assert.equal(plan.tactic,'Technique');assert.equal(plan.main.points,40);
 w.details[0].points=60;assert.equal(fightGuide(r,'test','p','v').tactic,undefined);
 assert.equal(fightGuide(r,'test','other','v'),null);
});
test('Téléchargement complet, erreur de somme, nouvelle tentative, installation unique',async()=>{
 const u=new EventEmitter(),events=[];let calls=0;
 u.checkForUpdates=async()=>{
  calls++;u.emit('update-available',{version:'9.0.0'});
  return {downloadPromise:Promise.resolve().then(()=>{
   if(calls===1)throw Object.assign(Error(),{code:'ERR_CHECKSUM_MISMATCH'});
   u.emit('update-downloaded',{version:'9.0.0'});
  })};
 };
 u.quitAndInstall=()=>{};
 const c=updater.attach(u,x=>events.push(x),true);
 assert.equal(u.disableDifferentialDownload,true);
 await Promise.all([c.check(),c.check()]);
 assert.equal(calls,1);assert.match(events.at(-1).update,/Intégrité/);
 assert.equal(c.install(),false);await c.check();assert.equal(c.install(),true);assert.equal(c.install(),false);
});
