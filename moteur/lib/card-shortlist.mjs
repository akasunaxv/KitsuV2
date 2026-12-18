// Pick at most three targets per family, without allowing an average to hide specialists.
// Scores compare the best tested trio after a pull with the best tested owned trio.
import {bannerRoster} from './banner-roster.mjs';
export const CARD_NOISE=3;
const fields=[['gainPve','Campagne 3★','pts',1],['gainTour','Tour','étages',4],['gainRaid','Raid','pts',1],['gainPvp','Arène simulée','pts',1]];
export function rankCardTargets(entries){
 const byId=new Map();
 for(const x of entries){
  if(!Number.isSafeInteger(x?.id)||!['MR','LR','LR-X'].includes(x.rarete))continue;
  const evidence=fields.flatMap(([field,mode,unit,scale])=>Number.isFinite(x[field])&&x[field]/scale>CARD_NOISE?[{field,mode,unit,gain:x[field],score:x[field]/scale}]:[]);
  if(!evidence.length)continue;
  const pve=Math.max(0,...evidence.filter(e=>e.field!=='gainPvp').map(e=>e.score)),pvp=evidence.find(e=>e.field==='gainPvp')?.score||0;
  if(!byId.has(x.id))byId.set(x.id,{id:x.id,carte:x.carte,rarete:x.rarete,possedee:!!x.possedee,evolution:x.evolution||null,projection:!!x.projectionOnly,
    evidence,pve,pvp,score:Math.max(pve,pvp),family:pve&&pvp?'PvE + PvP':pve?'PvE':'PvP',banners:[]});
  const names=byId.get(x.id).banners;
  if(x.banner&&!names.includes(x.banner))names.push(x.banner);
 }
 const rows=[...byId.values()],best=key=>rows.filter(r=>r[key]>0).sort((a,b)=>b[key]-a[key]||b.score-a.score||a.id-b.id).slice(0,3);
 return [...new Set([...best('pve'),...best('pvp')])].sort((a,b)=>b.score-a.score||a.id-b.id);
}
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
export function selectiveTargets({current,full,signature,open}){
 const compatible=iv=>iv?.nativePaired===true&&iv.searchRevision===3&&iv.version===signature.version&&iv.profile===signature.profile&&iv.collection===signature.collection&&iv.palier===signature.palier&&iv.reference?.source==='kitsuv2-auto'&&iv.inventoryKnown===true;
 const measured=compatible(current),entries=[],covered=new Set(),knownIds=new Set();
 if(open)for(const pool of open.values())for(const id of pool.ids||[])knownIds.add(id);
 if(measured&&open)for(const b of current.bannieres||[]){
  const pool=open.get(b.index);
  if(!pool?.ids||pool.serie!==b.serie||b.rosterAvailable!==true)continue;
  covered.add(b.index);
  for(const c of b.cartes||[])if(pool.ids.has(c.id))entries.push({...c,banner:pool.label});
 }
 const poolKnown=open!=null&&[...open.values()].every(p=>p.ids!=null);
 const catReady=compatible(full)&&full.scope!=='active-banners'&&Array.isArray(full.catalogue?.cartes)&&full.coverage?.total>0&&full.coverage.attempted===full.coverage.total;
 const cat=catReady?full.catalogue.cartes.filter(c=>!knownIds.has(c.id)&&(c.mesuree||c.projectionMesuree)).map(c=>
  !c.mesuree&&c.projectionMesuree?{...c,...c.projection,projectionOnly:true}:c):[];
 return {banners:rankCardTargets(entries),catalogue:rankCardTargets(cat),ready:measured&&open!=null,
  partial:open!=null&&covered.size<open.size,poolKnown,catalogueReady:catReady};
}
