// Read-only exploratory HP diagnostic. Never infer the server's base multiplier
// from a ratio of already modified combat HP. Opponent-dependent effects may differ.
const present=x=>typeof x==='string'&&x.length>0;
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const positive=x=>finite(x)&&x>0;
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const median=xs=>{const s=[...xs].sort((a,b)=>a-b),i=Math.floor(s.length/2);return s.length?(s.length%2?s[i]:(s[i-1]+s[i])/2):null;};
const stats=xs=>({n:xs.length,median:median(xs),min:xs.length?Math.min(...xs):null,max:xs.length?Math.max(...xs):null});
const WINDOW=24*60*60*1000;
function config(row){
 if(!integer(row.accountAwakening)||!integer(row.transcendences)||!Array.isArray(row.ownTeam)||row.ownTeam.length!==3)return null;
 if(new Set(row.ownTeam.map(u=>u.cardId)).size!==3)return null;
 const cards=[];
 for(const u of row.ownTeam){
  if(!integer(u.cardId)||u.cardId===0||!integer(u.level)||u.level===0||!integer(u.stars)||typeof u.awakened!=='boolean'||
    !positive(u.hpOutsideCombat)||u.hpOutsideSource!=='native-team-setup-modules-links-bonuses'||
    !Array.isArray(u.modules)||!Array.isArray(u.selectedLinks)||u.selectedLinks.some(x=>!present(x)))return null;
  if(u.modules.some(m=>!m||!present(m.id)||!integer(m.slot)||!integer(m.rarity)||!integer(m.level))||
    new Set(u.modules.map(m=>m.slot)).size!==u.modules.length)return null;
  cards.push([u.cardId,u.level,u.stars,u.awakened,u.hpOutsideCombat,
    u.modules.map(m=>[m.slot,m.id,m.rarity,m.level]).sort((a,b)=>a[0]-b[0]),[...u.selectedLinks].sort()]);
 }
 return JSON.stringify([row.accountAwakening,row.transcendences,cards]);
}
export function arenaHpDiagnostic(records){
 const groups=new Map(),patches=new Map(),excluded={missingPatch:0,notInitial:0,unsupportedMode:0,untrustedInitial:0,incompleteConfiguration:0,duplicate:0,conflicting:0};
 const seen=new Set();
 for(const r of Array.isArray(records)?records:[]){
  if(!r||!['pvp','pve'].includes(r.mode))continue;
  if(r.conflicting){excluded.conflicting++;continue;}
  if(!present(r.id)||seen.has(r.id)){excluded.duplicate++;continue;}seen.add(r.id);
  if(!present(r.engineVersion)||!present(r.gameVersion)){excluded.missingPatch++;continue;}
  if(r.mode==='pve'&&r.submode!=='campaign'){excluded.unsupportedMode++;continue;}
  if(r.captureQuality!=='start'){excluded.notInitial++;continue;}
  const source=r.mode==='pvp'?'match-initial-key':'live-initial-state';
  if((r.mode==='pvp'&&r.observedPvp!==true)||!Array.isArray(r.ownTeam)||r.ownTeam.length!==3||
     r.ownTeam.some(u=>u.hpStartSource!==source||!positive(u.hpMaxAtStart))){excluded.untrustedInitial++;continue;}
  const key=config(r);if(!key||!positive(r.startedAt)){excluded.incompleteConfiguration++;continue;}
  const patch=JSON.stringify([r.engineVersion,r.gameVersion]);
  const summary=patches.get(patch)||{engineVersion:r.engineVersion,gameVersion:r.gameVersion,pvp:0,pve:0,paired:0,referenceRatios:[],matchRatios:[]};
  summary[r.mode]++;
  if(r.mode==='pvp')summary.referenceRatios.push(median(r.ownTeam.map(u=>u.hpMaxAtStart/u.hpOutsideCombat)));
  patches.set(patch,summary);
  const groupKey=JSON.stringify([patch,key]),group=groups.get(groupKey)||{patch,pve:[],pvp:[]};group[r.mode].push(r);groups.set(groupKey,group);
 }
 // Each PvE/PvP observation used at most once, within 24h and with the same
 // ordered owned trio, patch and known save configuration. Not a controlled enemy comparison.
 for(const group of groups.values()){
  const a=group.pve.sort((x,y)=>x.startedAt-y.startedAt),b=group.pvp.sort((x,y)=>x.startedAt-y.startedAt),s=patches.get(group.patch);
  let i=0,j=0;
  while(i<a.length&&j<b.length){
   const delta=b[j].startedAt-a[i].startedAt;
   if(delta>WINDOW){i++;continue;}if(delta< -WINDOW){j++;continue;}
   s.paired++;
   s.matchRatios.push(median(b[j].ownTeam.map((u,k)=>u.hpMaxAtStart/a[i].ownTeam[k].hpMaxAtStart)));
   i++;j++;
  }
 }
 return {status:'exploratory-only',verifiedMultiplier:null,excluded,patches:[...patches.values()].map(s=>({
  engineVersion:s.engineVersion,gameVersion:s.gameVersion,eligiblePvp:s.pvp,eligiblePve:s.pve,pairedMatches:s.paired,
  pvpToReconstructedOutside:stats(s.referenceRatios),pvpToObservedPve:stats(s.matchRatios)
 })),note:'Ratios use match-level medians. Known save configuration is not proof of actual match equipment or identical opponent-dependent bonuses. Native base HP multiplier remains unverified.'};
}
