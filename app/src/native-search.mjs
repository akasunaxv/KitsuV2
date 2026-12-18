// This file is installed at moteur/optimiser-v2.mjs by prepare.cjs.
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,mkdirSync,writeFileSync,renameSync,existsSync} from 'node:fs';
import path from 'node:path';
import {loadEngine,engineDir} from './lib/charger.mjs';
import {SAVE,arg,log} from './lib/commun.mjs';
import {ouvrirJournal} from './lib/journal.mjs';
import {dir as D} from './lib/chemins.mjs';
import {optimizationProfile,arenaContext} from './lib/campaign.mjs';
import {search} from './lib/v2search/search.mjs';
import {worldArenaProfile,worldArenaCards,observedWorldOpponents,worldRunCounts} from './lib/v2search/arena-world.mjs';
import {openScoreCache} from './lib/v2search/score-cache.mjs';
import {motorProvenance} from './lib/brain-motors.mjs';

import {readMemory,writeMemory} from './lib/team-memory-store.mjs';
import {labels} from './lib/v2search/tactics.mjs';
import {proposedTeams} from './lib/team-memory.mjs';
const opt=JSON.parse(arg('options','{}'));
if(!['tower','raid','arena'].includes(opt.mode)||![64,128,256].includes(opt.trials)||!['stock','equipped','farm','off'].includes(opt.gear)||!['owned','global',undefined].includes(opt.roster))throw Error('Paramètres de calcul invalides.');
opt.roster=opt.roster==='global'?'global':'owned';
const world=opt.mode==='arena'&&opt.roster==='global',worldRanking=world&&!opt.enemy?.some(Boolean);
const save=world?worldArenaProfile():SAVE;
if(!save.owned)throw Error('Synchronise ta collection avant de lancer un calcul.');
if(opt.roster==='global')opt.gear='farm';
// Do not apply a personal equipment wrapper to the independent world simulation.
if(world)process.env.KITSU_GEAR=JSON.stringify({kind:'off'});
const eng=await loadEngine(),{G,version}=eng;
if(world){
 let observations=[];
 try{const rows=JSON.parse(readFileSync(D('data','combats-observes.json'),'utf8'));if(Array.isArray(rows))observations=rows}catch{/* no observed PvP matches yet */}
 opt.observedOpponents=observedWorldOpponents(observations.filter(row=>row.version===version),worldArenaCards(G),12,version);
}
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const assets=path.join(engineDir(version),'assets'),engine=createHash('sha256');
for(const f of readdirSync(assets).filter(f=>f.endsWith('.js')&&!f.endsWith('.memo.js')).sort()){
 engine.update(f);engine.update(readFileSync(path.join(assets,f)));
}
const source=createHash('sha256');
for(const f of ['search','roster','learner','paired','opening','tower','raid','raid-strategy','tactics'])source.update(readFileSync(new URL('./lib/v2search/'+f+'.mjs',import.meta.url)));
// Retain the previous score namespace: evaluator and existing sampled scores are unchanged.
source.update(readFileSync(new URL('./lib/arene.mjs',import.meta.url)));
for(const f of ['arena-world','arena-insights'])source.update(readFileSync(new URL('./lib/v2search/'+f+'.mjs',import.meta.url)));
const fingerprint=optimizationProfile(save);
const engineId=engine.digest('hex'),sourceId=source.digest('hex');
const context=opt.mode==='arena'&&!world?arenaContext(save):null;
const key=hash([engineId,sourceId,fingerprint,{...opt,practice:undefined},...(context?[context]:[])]);
// Exact 6.9.8 score-only migration. Changes to the evaluator invalidate this allowance.
const oldKey=sourceId==='1fa086133602336b4671b6f5dabf2a8c0f9c1268f7e64fc58b836df9c5ebdfee'?hash([engineId,'5607f1f2ea14be9b53e537954a4f9ccbf9a546b73651fe0d57400293625254e3',fingerprint,{...opt,practice:undefined}]):null;
const modelKey=hash([engineId,sourceId,fingerprint,opt.roster,readFileSync(new URL('./lib/v2search/tactics.mjs',import.meta.url),'utf8')]);
const memoryFile=D('data','equipes-'+hash([engineId,fingerprint,opt.roster])+'.json');
const memory=readMemory(memoryFile,engineId,fingerprint);
const proposals=proposedTeams(memory,opt.mode,8);
const bankFile=D('data','apprentissage-'+modelKey+'.json');
let bank=[];
try{bank=JSON.parse(readFileSync(bankFile,'utf8')).filter(x=>x.modelKey===modelKey)}catch{bank=[]}
const peers=bank.filter(x=>x.mode===opt.mode&&x.key!==key).map(x=>({tactics:x.tactics,policy:x.learned?.policy}));
const started=Date.now(),cpuStart=process.cpuUsage(),memoryStart=process.memoryUsage().rss;let peakRss=memoryStart;
// Exact engine and evaluator identity shared across world ranking trial budgets.
const duelNamespace=hash([engineId,sourceId,fingerprint,'arena-world-fixed-v1']);
let J;
if(worldRanking){
 try{mkdirSync(D('data'),{recursive:true});J=await openScoreCache(D('data','arena-scores-'+duelNamespace+'.sqlite'));}
 catch(e){log('Cache SQLite indisponible : journal local de secours ('+e.message+').');}
}
J??=ouvrirJournal(D('data','journal-optimisation-'+opt.mode+(world?'-world-'+key.slice(0,24):'')+'.jsonl'));
let reused=0,reportReusedDuels=0;
const memo={get:k=>{const x=J.get(hash([key,k]))??(oldKey?J.get(hash([oldKey,k])):null);if(x==null)return null;try{const v=JSON.parse(x);return Number.isFinite(v.score)?v:null}catch{return null}},
 set:(k,v)=>J.set(hash([key,k]),JSON.stringify(v)),hit:n=>{reused+=n}};
if(worldRanking)memo.world={get:k=>{try{return JSON.parse(J.get(hash([duelNamespace,k]))??'null')}catch{return null}},set:(k,v)=>J.set(hash([duelNamespace,k]),JSON.stringify(v))};
// Native search already evaluates every admissible trio; a currently equipped team is only a candidate.
const seeds=[save.team].filter(t=>Array.isArray(t)&&t.length===3&&new Set(t).size===3&&t.every(id=>save.owned[id]>0));
let previous;
const file=D('resultats','optimisation-'+opt.mode+(world&&!worldRanking?'-global-custom':opt.roster==='global'?'-global':'')+'.json');
{
 try{
  const old=JSON.parse(readFileSync(file,'utf8'));
  if(old.analysisKey===key&&old.podium?.length){
   previous={...old,total:0};reportReusedDuels=(old.total||0)+(old.reused||0);reused+=reportReusedDuels;
   log('Podium compatible · reprise sans rejouer les simulations.');
  }
 }catch{/* No compatible finished report. */}
}
const learned=bank.find(x=>x.key===key);
if(previous&&previous.modelKey!==modelKey){delete previous.tactics;delete previous.learned}
if(learned)peers.push({sameContext:true,...learned});
const iter=search(G,save,opt,previous,peers,memo,seeds,proposals);
log('Journal local : '+J.taille()+' entrées disponibles.');
let last=0;
try{
 for(let item=iter.next();;item=iter.next()){
  if(item.done){
   peakRss=Math.max(peakRss,process.memoryUsage().rss);
   const cpu=process.cpuUsage(cpuStart);
   const result={...item.value,performance:{durationMs:Date.now()-started,cpuMs:(cpu.user+cpu.system)/1000,peakRssSampled:peakRss,startRss:memoryStart,journalEntries:J.taille(),cacheBackend:J.backend||'jsonl',cacheKiB:J.cacheKiB??null,reused},modelKey,trainingSamples:memory.length,proposed:proposals.length,fingerprint,version,date:Date.now(),reused,analysisKey:key,rosterMode:opt.roster,...(context?{arenaContext:context}:{})};
   // Stamp the real producer identity, but never certify a simulation as observed truth.
   const manifest=JSON.parse(readFileSync(path.join(engineDir(version),'manifest.json'),'utf8'));
   result.brainProvenance=motorProvenance({mode:opt.mode,roster:opt.roster,patch:manifest.dom||version,engineVersion:version,
    engineFingerprint:engineId,evaluatorFingerprint:sourceId,profile:fingerprint,context,analysisKey:key,
    createdAt:result.date,newTrials:result.total,reusedTrials:reused});
   if(result.worldArena)result.worldArena={...result.worldArena,simulations:worldRunCounts({newDuels:result.total,reusedDuels:reused,reportReusedDuels,trios:result.worldArena.simulations,reusedReport:!!previous})};
   if(result.tactics)result.tactics.label=labels[result.tactics.active];
   mkdirSync(D('resultats'),{recursive:true});
   if(result.tactics||result.learned){
    const entry={key,team:JSON.stringify(result.learned?result.counters[0].t:result.podium[0].t),mode:opt.mode,modelKey,tactics:result.tactics,learned:result.learned};
    const next=[entry,...bank.filter(x=>x.key!==key)].slice(0,24);
    writeFileSync(bankFile+'.new',JSON.stringify(next),{mode:0o600});renameSync(bankFile+'.new',bankFile);
   }
   writeMemory(memoryFile,engineId,fingerprint,{mode:opt.mode,context:key,date:result.date,rows:result.podium.map(p=>({score:p.score,team:p.t}))});
   if(worldRanking){
    // Immutable reference by engine, simulator, assumptions and budget. Keep old patches.
    const dir=D('resultats','arena-world-history');
    mkdirSync(dir,{recursive:true});
    const archive=path.join(dir,key+'.json');
    if(!existsSync(archive)){
      writeFileSync(archive+'.new',JSON.stringify(result));renameSync(archive+'.new',archive);
    }else{
      // Keep the original measured report/date rather than pretending a cache hit is a fresh ranking.
      const saved=JSON.parse(readFileSync(archive,'utf8'));
      if(saved.analysisKey===key&&saved.worldArena)result.date=saved.date;
    }
   }
   writeFileSync(file+'.new',JSON.stringify(result));renameSync(file+'.new',file);
   log('Calcul terminé · '+result.total+' nouvelles simulations · '+reused+' reprises du journal.');break;
  }
  if(Date.now()-last>=1000||item.value.i===item.value.max){
   J.flush();peakRss=Math.max(peakRss,process.memoryUsage().rss);
   const {step,i,max,total}=item.value;
   log(step+' · '+i+'/'+max+' · '+total+' nouvelles simulations · '+reused+' reprises');
   last=Date.now();
  }
 }
}finally{try{J.flush()}finally{J.close?.()}}

