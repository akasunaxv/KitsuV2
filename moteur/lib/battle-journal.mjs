// Local-only, allow-listed battle journal. Never persist raw requests, headers, cookies, tokens or player identity.
import { arenaHpDiagnostic } from './arena-hp-diagnostic.mjs';
const text=(v,max=120)=>typeof v==='string'?v.slice(0,max):null;
const number=(v,min=0,max=1e9)=>v!=null&&v!==''&&Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max?Number(v):null;
const id=v=>Number.isSafeInteger(Number(v))&&Number(v)>0?Number(v):null;
const list=(v,limit=24)=>Array.isArray(v)?v.slice(0,limit):null;

export function normalizeBattleUnit(x){
 if(!x||typeof x!=='object')return null;
 const card=id(x.cardId??x.id);
 if(!card)return null;
 const modules=list(x.modules,8)?.map(m=>m&&typeof m==='object'?{
  id:text(String(m.id??''),80),slot:number(m.slot,0,8),name:text(m.name,100),description:text(m.description,500),rarity:number(m.rarity??m.r,1,10),level:number(m.level??m.lv,0,100)
 }:null).filter(Boolean)??null;
 const passives=list(x.passives,16)?.map(p=>typeof p==='string'?{id:text(p,100),name:null,description:null}:p&&typeof p==='object'?{
  id:text(String(p.id??p.key??''),100),name:text(p.name??p.label,120),description:text(p.description??p.desc,500)
 }:null).filter(Boolean)??null;
 const collectives=list(x.collectives,24)?.map(p=>p&&typeof p==='object'?{
  id:text(String(p.id??''),100),name:text(p.name,120),series:text(p.series,100),description:text(p.description,500),stat:text(p.stat,60),value:number(p.value??p.pct,-100,100),cardIds:list(p.cardIds,3)?.map(id).filter(Boolean)??null,selected:typeof p.selected==='boolean'?p.selected:null
 }:null).filter(Boolean)??null;
 const effects=list(x.effects,32)?.map(e=>typeof e==='string'?text(e,100):e&&typeof e==='object'?{
  id:text(String(e.id??e.key??''),100),stacks:number(e.stacks,0,100),remaining:number(e.remaining??e.turns,0,10000)
 }:null).filter(Boolean)??null;
 return {
  cardId:card,name:text(x.name),rarity:text(x.rarity,20),
  level:number(x.level,1,200),stars:number(x.stars,0,30),awakened:typeof x.awakened==='boolean'?x.awakened:null,
  modules,passives,collectives,selectedLinks:list(x.selectedLinks,12)?.map(v=>text(v,100)).filter(Boolean)??null,
  hpOutsideCombat:number(x.hpOutsideCombat,0,1e9),hpOutsideSolo:number(x.hpOutsideSolo,0,1e9),hpOutsideSource:text(x.hpOutsideSource,100),
  hpStartSource:['match-initial-key','live-initial-state'].includes(x.hpStartSource)?x.hpStartSource:null,
  hpMaxAtStart:number(x.hpMaxAtStart,0,1e9),hpMaxAtCapture:number(x.hpMaxAtCapture,0,1e9),hpAtCapture:number(x.hpAtCapture,0,1e9),
  atkAtStart:number(x.atkAtStart,0,1e9),defAtStart:number(x.defAtStart,0,1e9),spdAtStart:number(x.spdAtStart,0,1e9),
  effects
 };
}

export function normalizeBattleRecord(x){
 if(!x||typeof x!=='object'||!['pve','pvp'].includes(x.mode))return null;
 if(typeof x.id!=='string'||!x.id||x.id.length>240)return null;
 if(!Number.isSafeInteger(x.startedAt)||x.startedAt<=0)return null;
 const result=['win','lose','draw','unknown'].includes(x.result)?x.result:'unknown';
 const own=list(x.ownTeam,3)?.map(normalizeBattleUnit).filter(Boolean)??[];
 const enemy=list(x.enemyTeam,3)?.map(normalizeBattleUnit).filter(Boolean)??[];
 if(!own.length||!enemy.length)return null;
 const resultSource=['server','game-state','replay','unknown'].includes(x.resultSource)?x.resultSource:'unknown';
 const quality=['start','first-observed','end-only'].includes(x.captureQuality)?x.captureQuality:'unknown';
 return {
  schema:1,id:x.id,conflicting:x.conflicting===true,mode:x.mode,submode:text(x.submode,40),fightId:text(x.fightId,200),
  engineVersion:text(x.engineVersion,100),gameVersion:text(x.gameVersion,100),
  accountAwakening:number(x.accountAwakening,0,10000),transcendences:number(x.transcendences,0,10000),observedPvp:typeof x.observedPvp==='boolean'?x.observedPvp:null,
  startedAt:x.startedAt,endedAt:number(x.endedAt,0,9e15),durationMs:number(x.durationMs,0,9e9),
  captureQuality:quality,cycleAtCapture:number(x.cycleAtCapture,0,1e6),actionsAtCapture:number(x.actionsAtCapture,0,1e6),
  ownTeam:own,enemyTeam:enemy,result,resultSource,
  replayResult:['win','lose','draw'].includes(x.replayResult)?x.replayResult:null,
  turns:number(x.turns,0,1e6),ownKnockouts:number(x.ownKnockouts,0,3),enemyKnockouts:number(x.enemyKnockouts,0,100),
  actionCount:number(x.actionCount,0,1e6),
  dataCoverage:(()=>{
   const units=[...own,...enemy],count=key=>units.filter(u=>u[key]!=null).length;
   return {
    levels:count('level'),stars:count('stars'),modules:count('modules'),passives:count('passives'),
    collectives:count('collectives'),selectedLinks:count('selectedLinks'),
    hpOutsideCombat:count('hpOutsideCombat'),hpOutsideSolo:count('hpOutsideSolo'),
    hpMaxAtStart:count('hpMaxAtStart'),hpMaxAtCapture:count('hpMaxAtCapture'),hpAtCapture:count('hpAtCapture'),
    atkAtStart:count('atkAtStart'),defAtStart:count('defAtStart'),spdAtStart:count('spdAtStart')
   };
  })()
 };
}

// Retries and concurrent Coach syncs may arrive out of order. Never let a provisional
// snapshot erase a completed result, or a later observation erase the initial state.
function mergeBattleRecord(previous,incoming){
 if(!previous)return incoming;
 // A local ID should identify one fight. Do not mix incompatible records.
 if(previous.mode!==incoming.mode||previous.startedAt!==incoming.startedAt||previous.engineVersion&&incoming.engineVersion&&previous.engineVersion!==incoming.engineVersion||previous.gameVersion&&incoming.gameVersion&&previous.gameVersion!==incoming.gameVersion)return {...previous,conflicting:true};
 const sourceRank={unknown:0,replay:1,'game-state':2,server:3};
 const qualityRank={unknown:0,'end-only':1,'first-observed':2,start:3};
 const oldResult=previous.result==='unknown'?-1:sourceRank[previous.resultSource];
 const newResult=incoming.result==='unknown'?-1:sourceRank[incoming.resultSource];
 const conflicting=previous.conflicting||incoming.conflicting||(oldResult===3&&newResult===3&&previous.result!==incoming.result);
 const outcome=newResult>oldResult||(newResult===oldResult&&(newResult>=0||(incoming.endedAt??0)>(previous.endedAt??0)))?incoming:previous;
 const snapshot=qualityRank[incoming.captureQuality]>qualityRank[previous.captureQuality]?incoming:previous;
 return normalizeBattleRecord({
  ...outcome,conflicting,
  captureQuality:snapshot.captureQuality,cycleAtCapture:snapshot.cycleAtCapture,actionsAtCapture:snapshot.actionsAtCapture,
  ownTeam:snapshot.ownTeam,enemyTeam:snapshot.enemyTeam,
  engineVersion:snapshot.engineVersion,gameVersion:snapshot.gameVersion,accountAwakening:snapshot.accountAwakening,transcendences:snapshot.transcendences,observedPvp:snapshot.observedPvp
 });
}

export function mergeBattleRecords(old,incoming,limit=10000){
 const rows=new Map();
 for(const x of Array.isArray(old)?old:[]){const r=normalizeBattleRecord(x);if(r)rows.set(r.id,mergeBattleRecord(rows.get(r.id),r));}
 for(const x of (Array.isArray(incoming)?incoming:[]).slice(-200)){const r=normalizeBattleRecord(x);if(r)rows.set(r.id,mergeBattleRecord(rows.get(r.id),r));}
 const sorted=[...rows.values()].sort((a,b)=>a.startedAt-b.startedAt).slice(-Math.max(1,Math.min(50000,limit)));
 const keep=[];let bytes=0;for(let i=sorted.length-1;i>=0;i--){const size=new TextEncoder().encode(JSON.stringify(sorted[i])).length;if(bytes+size>32*1024*1024)break;keep.push(sorted[i]);bytes+=size;}
 return keep.reverse();
}

export function battleJournalCoverage(records){
 const rows=(Array.isArray(records)?records:[]).map(normalizeBattleRecord).filter(Boolean);
 const units=rows.flatMap(r=>[...r.ownTeam,...r.enemyTeam]);
 const count=key=>units.filter(u=>u[key]!=null).length;
 return {
  hpDiagnostic:arenaHpDiagnostic(rows),
  records:rows.length,conflicting:rows.filter(r=>r.conflicting).length,pve:rows.filter(r=>r.mode==='pve').length,pvp:rows.filter(r=>r.mode==='pvp').length,
  completed:rows.filter(r=>r.result!=='unknown').length,unknown:rows.filter(r=>r.result==='unknown').length,
  start:rows.filter(r=>r.captureQuality==='start').length,firstObserved:rows.filter(r=>r.captureQuality==='first-observed').length,
  endOnly:rows.filter(r=>r.captureQuality==='end-only').length,units:units.length,
  levels:count('level'),stars:count('stars'),modules:count('modules'),passives:count('passives'),
  collectives:count('collectives'),selectedLinks:count('selectedLinks'),
  hpOutsideCombat:count('hpOutsideCombat'),hpOutsideSolo:count('hpOutsideSolo'),
  hpMaxAtStart:count('hpMaxAtStart'),hpMaxAtCapture:count('hpMaxAtCapture'),hpAtCapture:count('hpAtCapture'),
  atkAtStart:count('atkAtStart'),defAtStart:count('defAtStart'),spdAtStart:count('spdAtStart')
 };
}
