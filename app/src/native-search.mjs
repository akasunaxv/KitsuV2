// This file is installed at moteur/optimiser-v2.mjs by prepare.cjs.
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,mkdirSync,writeFileSync,renameSync} from 'node:fs';
import path from 'node:path';
import {loadEngine,engineDir} from './lib/charger.mjs';
import {SAVE,arg,log} from './lib/commun.mjs';
import {ouvrirJournal} from './lib/journal.mjs';
import {dir as D} from './lib/chemins.mjs';
import {optimizationProfile} from './lib/campaign.mjs';
import {search} from './lib/v2search/search.mjs';

import {readMemory,writeMemory} from './lib/team-memory-store.mjs';
import {labels} from './lib/v2search/tactics.mjs';
import {proposedTeams} from './lib/team-memory.mjs';
const opt=JSON.parse(arg('options','{}'));
if(!['tower','raid','arena'].includes(opt.mode)||![64,128,256].includes(opt.trials)||!['stock','equipped','farm','off'].includes(opt.gear)||!['owned','global',undefined].includes(opt.roster))throw Error('Paramètres de calcul invalides.');
if(!SAVE.owned)throw Error('Synchronise ta collection avant de lancer un calcul.');
opt.roster=opt.roster==='global'?'global':'owned';
if(opt.roster==='global')opt.gear='farm';
const eng=await loadEngine(),{G,version}=eng;
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const assets=path.join(engineDir(version),'assets'),engine=createHash('sha256');
for(const f of readdirSync(assets).filter(f=>f.endsWith('.js')&&!f.endsWith('.memo.js')).sort()){
 engine.update(f);engine.update(readFileSync(path.join(assets,f)));
}
const source=createHash('sha256');
for(const f of ['search','roster','learner','advisor','opening','tower','raid','raid-strategy'])source.update(readFileSync(new URL('./lib/v2search/'+f+'.mjs',import.meta.url)));
// Retain the previous score namespace: evaluator and existing sampled scores are unchanged.
source.update(readFileSync(new URL('./lib/arene.mjs',import.meta.url)));
const fingerprint=optimizationProfile(SAVE);
const engineId=engine.digest('hex'),sourceId=source.digest('hex');
const key=hash([engineId,sourceId,fingerprint,{...opt,practice:undefined}]);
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
const J=ouvrirJournal(D('data','journal-optimisation-'+opt.mode+'.jsonl'));
let reused=0;
const memo={get:k=>{const x=J.get(hash([key,k]))??(oldKey?J.get(hash([oldKey,k])):null);if(x==null)return null;try{const v=JSON.parse(x);return Number.isFinite(v.score)?v:null}catch{return null}},
 set:(k,v)=>J.set(hash([key,k]),JSON.stringify(v)),hit:n=>{reused+=n}};
// Native search already evaluates every admissible trio; a currently equipped team is only a candidate.
const seeds=[SAVE.team].filter(t=>Array.isArray(t)&&t.length===3&&new Set(t).size===3&&t.every(id=>SAVE.owned[id]>0));
let previous;
const file=D('resultats','optimisation-'+opt.mode+(opt.roster==='global'?'-global':'')+'.json');
{
 try{
  const old=JSON.parse(readFileSync(file,'utf8'));
  if(old.analysisKey===key&&old.podium?.length){
   previous={...old,total:0};reused+=(old.total||0)+(old.reused||0);
   log('Podium compatible · reprise sans rejouer les simulations.');
  }
 }catch{/* No compatible finished report. */}
}
const learned=bank.find(x=>x.key===key);
if(previous&&previous.modelKey!==modelKey){delete previous.tactics;delete previous.learned}
if(learned)peers.push({sameContext:true,...learned});
const iter=search(G,SAVE,opt,previous,peers,memo,seeds,proposals);
log('Journal local : '+J.taille()+' entrées disponibles.');
let last=0;
try{
 for(let item=iter.next();;item=iter.next()){
  if(item.done){
   const result={...item.value,modelKey,trainingSamples:memory.length,proposed:proposals.length,fingerprint,version,date:Date.now(),reused,analysisKey:key,rosterMode:opt.roster};
   if(result.tactics)result.tactics.label=labels[result.tactics.active];
   mkdirSync(D('resultats'),{recursive:true});
   if(result.tactics||result.learned){
    const entry={key,team:JSON.stringify(result.learned?result.counters[0].t:result.podium[0].t),mode:opt.mode,modelKey,tactics:result.tactics,learned:result.learned};
    const next=[entry,...bank.filter(x=>x.key!==key)].slice(0,24);
    writeFileSync(bankFile+'.new',JSON.stringify(next),{mode:0o600});renameSync(bankFile+'.new',bankFile);
   }
   writeMemory(memoryFile,engineId,fingerprint,{mode:opt.mode,context:key,date:result.date,rows:result.podium.map(p=>({score:p.score,team:p.t}))});
   writeFileSync(file+'.new',JSON.stringify(result));renameSync(file+'.new',file);
   log('Calcul terminé · '+result.total+' nouvelles simulations · '+reused+' reprises du journal.');break;
  }
  J.flush();
  if(Date.now()-last>=1000||item.value.i===item.value.max){
   const {step,i,max,total}=item.value;
   log(step+' · '+i+'/'+max+' · '+total+' nouvelles simulations · '+reused+' reprises');
   last=Date.now();
  }
 }
}finally{J.flush()}
