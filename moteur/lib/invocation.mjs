import { collectionSignature } from './plan.mjs';

export function cardBaseId(G, id) {
  try {
    const base = typeof G?.baseCardId === 'function' ? G.baseCardId(+id) : G?.CHAR_BY_ID?.[id]?.lrxBase;
    return base != null && Number.isFinite(+base) ? +base : +id;
  } catch {
    return +id;
  }
}

export function ownedBaseIds(G, S) {
  const ids = [
    ...Object.keys(S?.owned || {}).filter(id=>Number(S.owned[id])>0).map(Number),
    ...(S?.eveil?.cartes || []).map(Number),
  ];
  return new Set(ids.map(id => cardBaseId(G, id)));
}

export function isOwnedCard(G, S, EV, id, owned = ownedBaseIds(G, S)) {
  return Number(S?.owned?.[id])>0 || owned.has(cardBaseId(G, id)) || !!EV?.eveillee?.(+id);
}

// Read the real native campaign report: etages.trios and etages.combats.
// A report from another collection, or a run at current levels, is not a valid baseline for level-99 pulls.
export function nativeCampaignTeams(report, S, G, EV) {
  const data = report?.etages;
  if (
    report?.collection !== collectionSignature(S) ||
    report?.niveaux !== '99' ||
    !Array.isArray(data?.trios) ||
    !Array.isArray(data?.combats)
  ) return [];

  const owned = ownedBaseIds(G, S), stats = new Map();
  const seuil = Number.isFinite(Number(data.seuil)) ? Number(data.seuil) : 60;
  const add = (trioIndex, score, fightId) => {
    const ids = data.trios[Number(trioIndex)];
    const p = Number(score);
    if (!Array.isArray(ids) || ids.length !== 3 || !Number.isFinite(p) || p < seuil || p > 100) return;
    const bases = ids.map(id => cardBaseId(G, id));
    if (new Set(bases).size !== 3 || !bases.every(id => owned.has(id))) return;
    const key = bases.slice().sort((a, b) => a - b).join(',');
    let item = stats.get(key);
    if (!item) {
      item = { ids: ids.map(Number), fights: new Map() };
      stats.set(key, item);
    }
    const fight = String(fightId ?? stats.size);
    item.fights.set(fight, Math.max(item.fights.get(fight) ?? -1, p));
  };

  for (const row of data.combats) {
    if (!Array.isArray(row)) continue;
    const fightId = row[0];
    // Best trio on this combat, all safe alternatives, and best trio already at level 99.
    add(row[2], row[3], fightId);
    add(row[4], row[5], fightId);
    for (const pair of Array.isArray(row[9]) ? row[9] : []) {
      if (Array.isArray(pair)) add(pair[0], pair[1], fightId);
    }
    if (Array.isArray(row[10])) add(row[10][0], row[10][1], fightId);
  }

  return [...stats.values()]
    .map(x => ({
      ids: x.ids,
      average: [...x.fights.values()].reduce((a, b) => a + b, 0) / Math.max(1, x.fights.size),
      coverage: x.fights.size,
    }))
    .sort((a, b) => b.average - a.average || b.coverage - a.coverage)
    .slice(0, 8)
    .map(x => x.ids);
}

// Classement global d'une carte : les variantes LR-X sont rattachees a leur carte de base.
export function globalCardRanks(teams, G) {
  const ranks = new Map();
  for (let i = 0; i < (teams || []).length; i++) {
    const ids = teams[i]?.ids || teams[i]?.t || teams[i] || [];
    for (const raw of ids) {
      const id = Number(raw?.id ?? raw);
      if (!Number.isFinite(id)) continue;
      const base = cardBaseId(G, id);
      if (!ranks.has(base)) ranks.set(base, i + 1);
    }
  }
  return ranks;
}

// Une copie fait progresser d'une etoile jusqu'a 7. A 7 etoiles, une LR non eveillee
// peut passer en LR-X ; cette projection reste distincte de l'obtention effective.
export function nextDuplicatePlan(stars, rarete, awakened = false) {
  const current = Math.max(0, Math.min(7, Number.isFinite(+stars) ? Math.floor(+stars) : 0));
  const next = Math.min(7, current + 1);
  return {
    currentStars: current,
    nextStars: next,
    starGain: next - current,
    copiesToSeven: Math.max(0, 7 - current),
    awakeningPathPossible: rarete === 'LR' && !awakened,
    awakeningPossible: rarete === 'LR' && !awakened && next >= 7,
    alreadyAwakened: !!awakened || rarete === 'LR-X',
  };
}

// Fixed units: campaign and arena/raid in percentage points, tower in floors.
export function invocationGains(before, after) {
  const delta=(a,b,k)=>Number.isFinite(a)&&Number.isFinite(b)?Math.round((b-a)*k*10)/10:null;
  return {gainPve:delta(before?.v,after?.v,100),gainPvp:delta(before?.pvp,after?.pvp,100),
    gainTour:delta(before?.tower,after?.tower,1),gainRaid:delta(before?.raid,after?.raid,100)};
}
export function invocationUtility(g) {
  // A mode not measured cannot be treated as a loss or a zero.
  if(!Number.isFinite(g.gainPve)||!Number.isFinite(g.gainPvp))return null;
  const scores=[g.gainPve,g.gainPvp];
  if(Number.isFinite(g.gainTour))scores.push(g.gainTour/4); // 400-floor native horizon
  if(Number.isFinite(g.gainRaid))scores.push(g.gainRaid);
  return Math.max(0,...scores);
}
export function* legalInvocationTrios(ids, identify, allowed, target=null) {
  if(target!=null){
    for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
      const t=[target,ids[i],ids[j]];
      if(new Set(t.map(identify)).size===3&&allowed(t))yield t;
    }
  }else for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)for(let k=j+1;k<ids.length;k++){
    const t=[ids[i],ids[j],ids[k]];
    if(new Set(t.map(identify)).size===3&&allowed(t))yield t;
  }
}
export function bannerValue(cards,pityPool,rateKnown=false) {
  const pool=pityPool.map(id=>cards.find(c=>c.id===id));
  const complete=cards.length>0&&cards.every(c=>Number.isFinite(c.gain))&&pool.every(c=>Number.isFinite(c?.gain));
  const guarantee=pool.length&&complete?pool.reduce((a,c)=>a+Math.max(0,c.gain),0)/pool.length:null;
  const expected=complete&&rateKnown&&cards.every(c=>Number.isFinite(c.chanceX10)&&c.chanceX10>=0&&c.chanceX10<=100)
    ?cards.reduce((a,c)=>a+c.chanceX10/100*Math.max(0,c.gain),0):null;
  return {complete,guarantee,expected};
}

// Only propose a collective when the native engine confirms it is active in a legal trio.
// Missing cards refer to collection ownership, not cards merely absent from the current trio.
export function collectiveUnlocks(G, S, teams, allowed, limit=80) {
  const owned=ownedBaseIds(G,S), found=new Map(), links=G.LINKS||[];
  for(const team of teams){
    if(team.length!==3||!allowed(team))continue;
    const active=new Set(G.activeLinks(team).map(G.linkKey));
    const bases=new Set(team.map(id=>cardBaseId(G,id)));
    for(const l of links){
      const ids=[...new Set((l.ids||[]).map(Number))].filter(id=>G.CHAR_BY_ID[id]&&!G.CHAR_BY_ID[id].prototype);
      const key=G.linkKey(l);
      if(active.has(key)||!ids.some(id=>bases.has(cardBaseId(G,id))))continue;
      for(const id of ids){
        if(bases.has(cardBaseId(G,id)))continue;
        for(let slot=0;slot<3;slot++){
          const next=team.map((x,i)=>i===slot?id:x);
          if(new Set(next.map(x=>cardBaseId(G,x))).size!==3||!allowed(next))continue;
          if(!G.activeLinks(next).some(x=>G.linkKey(x)===key))continue;
          const missing=next.filter(x=>!owned.has(cardBaseId(G,x)));
          const k=key+'|'+team.join(',')+'|'+next.join(',');
          if(!found.has(k))found.set(k,{key,name:l.name,stat:l.stat,bonus:typeof G.linkPct==='function'?G.linkPct(l,next):l.pct,before:team.slice(),after:next,missing,replaced:team[slot],added:id});
        }
      }
    }
  }
  return [...found.values()].sort((a,b)=>a.missing.length-b.missing.length||b.bonus-a.bonus||a.key.localeCompare(b.key)).slice(0,limit);
}

// Bounded shortlist. Scores are used only for selection, not as final estimates.
export function retainCandidates(previous, incoming, limit) {
  if(!Number.isSafeInteger(limit)||limit<1)throw Error('Invalid candidate limit');
  const unique=new Map();
  for(const row of [...previous,...incoming]){
    if(!Number.isFinite(row?.v)||!Array.isArray(row.t))continue;
    const key=JSON.stringify(row.t);
    const old=unique.get(key);
    if(!old||row.v>old.v)unique.set(key,row);
  }
  return [...unique.values()].sort((a,b)=>b.v-a.v||JSON.stringify(a.t).localeCompare(JSON.stringify(b.t))).slice(0,limit);
}
// Fixed holdout seeds are shared across before/after runs, independent of selection.
export function invocationStage(stage) {
  const stages={screen:{count:1,seed:51000},refine:{count:3,seed:61000},tune:{count:2,seed:71000},select:{count:4,seed:81000},holdout:{count:8,seed:91000}};
  if(!Object.hasOwn(stages,stage))throw Error('Invalid invocation stage');
  return stages[stage];
}
// The catalogue is a coverage report, not a fictional ranking of untested cards.
export function invocationCatalogue(cards, measure, rarity, owned, baseId) {
  const modes=['gainPve','gainPvp','gainTour','gainRaid'];
  const rows=cards.filter(c=>!c.prototype&&['MR','LR','LR-X'].includes(rarity(c))).map(c=>{
    const r=measure.get(c.id);
    // Never apply a base LR's immediate acquisition score to an awakened variant.
    const parent=rarity(c)==='LR-X'?measure.get(baseId(c.id)):null;
    const values=Object.fromEntries(modes.map(k=>[k,Number.isFinite(r?.[k])?r[k]:null]));
    const projection=r?.projectionOnly&&r.projection&&modes.some(k=>Number.isFinite(r.projection[k]))?r.projection:parent&&Number.isFinite(parent.gainEveil)?{gainPve:parent.gainEveil,gainPvp:parent.gainEveilPvp??null,gainTour:parent.gainEveilTour??null,gainRaid:parent.gainEveilRaid??null}:null;
    return {id:c.id,carte:c.n,rarete:rarity(c),possedee:owned(c.id),duplicate:!!r?.duplicate,...values,globalRanks:{gainPve:r?.pveRank??null,gainPvp:r?.pvpRank??null},globalFresh:{gainPve:!!r?.pveGlobalFresh,gainPvp:!!r?.pvpGlobalFresh},projection,mesuree:modes.some(k=>values[k]!=null),projectionMesuree:!!projection,rangs:{},rangsEveil:{}};
  });
  for(const mode of modes){
    const ranked=rows.filter(r=>Number.isFinite(r[mode])&&!r.duplicate).sort((a,b)=>b[mode]-a[mode]||a.id-b.id);
    ranked.forEach((r,i)=>r.rangs[mode]=i+1);
    rows.filter(r=>Number.isFinite(r.projection?.[mode])).sort((a,b)=>b.projection[mode]-a.projection[mode]||a.id-b.id).forEach((r,i)=>r.rangsEveil[mode]=i+1);
  }
  return {total:rows.length,mesurees:rows.filter(r=>r.mesuree).length,projections:rows.filter(r=>r.projectionMesuree).length,cartes:rows.sort((a,b)=>a.rarete.localeCompare(b.rarete)||String(a.carte).localeCompare(String(b.carte)))};
}

// A learned score can propose an extra candidate, but cannot certify its result.
export function memoryShortlist(scored, proposed, limit=16, reserve=4) {
  const best=retainCandidates([],scored,Math.max(1,limit-reserve));
  return retainCandidates(best,proposed.filter(r=>!best.some(b=>JSON.stringify(b.t)===JSON.stringify(r.t))).sort((a,b)=>(b.prior??0)-(a.prior??0)).slice(0,Math.max(0,limit-best.length)),limit);
}
export function catalogueProgress(cards, results, rarity) {
  const wanted=cards.filter(c=>!c.prototype&&['MR','LR','LR-X'].includes(rarity(c)));
  return {total:wanted.length,attempted:wanted.filter(c=>results.has(c.id)).length,pending:wanted.filter(c=>!results.has(c.id)).map(c=>c.id)};
}
// Compare only the same collection; patch comparisons are indicative, not a proof of causal change.
export function catalogueChanges(previous,current) {
  if(!previous||!current||previous.profile!==current.profile||previous.version===current.version)return null;
  const old=new Map((previous.catalogue?.cartes||[]).map(c=>[c.id,c]));
  const modes=['gainPve','gainPvp','gainTour','gainRaid'];
  const added=[],changes=[];
  for(const c of current.catalogue?.cartes||[]){
    const p=old.get(c.id);if(!p){added.push({id:c.id,carte:c.carte,rarete:c.rarete});continue;}
    if(p.possedee!==c.possedee||p.duplicate!==c.duplicate)continue;
    for(const mode of modes)if(Number.isFinite(p[mode])&&Number.isFinite(c[mode])){
      const delta=Math.round((c[mode]-p[mode])*10)/10;
      if(Math.abs(delta)>=(mode==='gainTour'?12:3))changes.push({id:c.id,carte:c.carte,mode,avant:p[mode],apres:c[mode],delta});
    }
  }
  return {from:previous.version,to:current.version,added,changes:changes.sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)).slice(0,60),indicatif:true};
}
export { strategicRoadmap } from './lib-roadmap.mjs';

// Optional bounded preview, never described as exhaustive. Strong anchors and
// deterministic exploration across the full eligible partner pool.
export function sampleInvocationTrios(ids,identify,allowed,target=null,limit=384,seedTeams=[]){
 const out=[],seen=new Set(),pool=ids.filter(id=>target==null||identify(id)!==identify(target));
 const add=parts=>{if(out.length>=limit)return;const t=target==null?parts:[target,...parts];
  const key=t.map(identify).sort((a,b)=>a-b).join(',');
  if(t.length===3&&new Set(t.map(identify)).size===3&&!seen.has(key)&&allowed(t)){seen.add(key);out.push(t);}
 };
 if(pool.length<(target==null?3:2))return out;
 // Seed with teams actually measured by native campaign / global PVE / global PVP.
 // These are search starting points only: they are never forced as recommendations.
 for(const raw of seedTeams||[]){
  if(!Array.isArray(raw)||raw.length!==3)continue;
  const team=raw.map(Number);
  if(target==null)add(team);
  else for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)add([team[i],team[j]]);
  if(out.length>=limit)break;
 }
 const anchors=pool.slice(0,Math.min(8,pool.length));
 for(let k=0;k<anchors.length&&out.length<limit;k++)for(let i=0;i<pool.length&&out.length<limit;i++){
  if(target!=null)add([pool[i],anchors[k]]);
  else add([pool[i],anchors[k],anchors[(k+1)%anchors.length]]);
 }
 let state=(Number(target)||91723)>>>0||1;
 const next=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)%pool.length;};
 for(let i=0;i<limit*30&&out.length<limit;i++)add(Array.from({length:target==null?3:2},()=>pool[next()]));
 return out;
}
