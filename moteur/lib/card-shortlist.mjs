// Acquisition recommendations compare a new card against the player's owned reference.
import {bannerRoster} from './banner-roster.mjs';
export const CARD_NOISE=3, FAMILY_LIMIT=10;
const fields=[['gainPve','Campagne 3★','pts',1,'pve'],['gainTour','Tour','étages',4,'tower'],['gainRaid','Raid','pts',1,'raid'],['gainPvp','Arène simulée','pts',1,'pvp']];
function collectTargets(entries,{owned=()=>false,base=id=>id,name=id=>String(id)}={}){
 const byId=new Map(),sample=new Map(),watch=new Map();
 for(const x of entries){
  if(!Number.isSafeInteger(x?.id)||!['MR','LR','LR-X'].includes(x.rarete)||x.possedee||x.duplicate||owned(x.id))continue;
  const key=base(x.id);
  if(!sample.has(key)||Number.isFinite(x.gainPvp))sample.set(key,x.gainPvp);
  const evidence=fields.flatMap(([field,mode,unit,scale,k])=>{
   const gain=x[field];if(!Number.isFinite(gain)||gain/scale<=CARD_NOISE)return [];
   const team=x.validatedTeams?.[k]?.t;
   return [{field,mode,unit,gain,score:gain/scale,partners:Array.isArray(team)?team.filter(c=>base(c.id)!==key).map(c=>name(c.id)):[]}];
  });
  if(!evidence.length){
   // Below the comparison threshold: these are observations for testing, never a pull recommendation.
   const seen=fields.map(([field,mode,unit,scale])=>({field,mode,unit,gain:x[field],score:x[field]/scale})).filter(e=>Number.isFinite(e.gain)&&e.score>=1).sort((a,b)=>b.score-a.score);
   if(seen.length&&(!watch.has(key)||watch.get(key).score<seen[0].score))watch.set(key,{carte:x.carte,id:x.id,banner:x.banner,...seen[0]});
   continue;
  }
  const pve=Math.max(0,...evidence.filter(e=>e.field!=='gainPvp').map(e=>e.score)),pvp=evidence.find(e=>e.field==='gainPvp')?.score||0;
  // Do not mix the simulated gains of different forms into a fictional single card.
  // Prefer an immediately obtainable card to its projected awakening, then the stronger observation.
  const row={id:x.id,carte:x.carte,rarete:x.rarete,possedee:false,projection:!!x.projectionOnly,
    evidence,pve,pvp,score:Math.max(pve,pvp),family:pve&&pvp?'PvE + PvP':pve?'PvE':'PvP',banners:x.banner?[x.banner]:[]};
  const old=byId.get(key);
  if(!old)byId.set(key,row);
  else if(old.id===row.id){if(x.banner&&!old.banners.includes(x.banner))old.banners.push(x.banner);}
  else if(old.projection!==row.projection?!row.projection:row.score>old.score)byId.set(key,row);
 }
 const candidates=[...byId.values()],best=key=>candidates.filter(r=>r[key]>0).sort((a,b)=>b[key]-a[key]||b.score-a.score||a.id-b.id).slice(0,FAMILY_LIMIT);
 const pv=best('pvp'),ve=best('pve'),rows=[...new Set([...ve,...pv])].sort((a,b)=>b.score-a.score||a.id-b.id);
 for(const r of rows)r.section=pv.includes(r)?'PvP':'PvE';
 return {rows,watch:[...watch.entries()].filter(([id])=>!byId.has(id)).map(([,v])=>v).sort((a,b)=>b.score-a.score||a.id-b.id).slice(0,Math.max(0,10-rows.length)),
   pvpMeasured:[...sample.values()].filter(Number.isFinite).length,missing:sample.size};
}
export function rankCardTargets(entries,options){return collectTargets(entries,options).rows;}
// Recheck the open game rosters when reading a saved report (a banner can expire between runs).
export function liveCardPools(G,S,now){
 if(!Array.isArray(G?.BANNERS))return null;
 const result=new Map(), profile={...S,rb:{...S?.rb}};
 for(let index=0;index<G.BANNERS.length;index++){
  const b=G.BANNERS[index];let norm=false,souv=false;
  try{norm=typeof G.bannersOpen==='function'?!!G.bannersOpen(now,b):b.until>now&&(b.opens||b.from||0)<=now;
   souv=!!S?.rb?.at&&typeof G.memoryBannerOpen==='function'&&G.memoryBannerOpen(profile,now,b);
  }catch{return null;}
  if(!norm&&!souv)continue;
  const roster=bannerRoster(G,b,now,{memory:!!souv,quick:true});
  result.set(index,{serie:b.series,label:(souv&&!norm?'Souvenirs ':'')+b.series,ids:roster.available?new Set([...roster.lr,...roster.mr]):null});
 }
 return result;
}
export function selectiveTargets({current,full,signature,open,owned,base=id=>id,name}){
 const compatible=iv=>iv?.nativePaired===true&&iv.searchRevision===4&&iv.version===signature.version&&iv.profile===signature.profile&&iv.collection===signature.collection&&iv.palier===signature.palier&&iv.reference?.source==='kitsuv2-auto'&&iv.inventoryKnown===true;
 const measured=compatible(current),entries=[],covered=new Set(),knownIds=new Set();
 if(open)for(const pool of open.values())for(const id of pool.ids||[])knownIds.add(base(id));
 if(measured&&open)for(const b of current.bannieres||[]){
  const pool=open.get(b.index);
  if(!pool?.ids||pool.serie!==b.serie||b.rosterAvailable!==true)continue;
  covered.add(b.index);
  for(const c of b.cartes||[])if(pool.ids.has(c.id))entries.push({...c,banner:pool.label});
 }
 const poolKnown=open!=null&&[...open.values()].every(p=>p.ids!=null);
 const catReady=compatible(full)&&full.scope!=='active-banners'&&Array.isArray(full.catalogue?.cartes)&&full.coverage?.total>0&&full.coverage.attempted===full.coverage.total;
 const cat=catReady?full.catalogue.cartes.filter(c=>!knownIds.has(base(c.id))&&(c.mesuree||c.projectionMesuree)).map(c=>
  !c.mesuree&&c.projectionMesuree?{...c,...c.projection,projectionOnly:true}:c):[];
 const a=collectTargets(entries,{owned,base,name}),b=collectTargets(cat,{owned,base,name});
 return {banners:a.rows,catalogue:b.rows,watch:a.watch,arena:{measured:a.pvpMeasured,candidates:a.missing,reference:measured?current?.modes?.arene??null:null,opponents:measured?current?.arenaPanelSize??null:null},ready:measured&&open!=null,
  partial:open!=null&&covered.size<open.size,poolKnown,catalogueReady:catReady};
}
