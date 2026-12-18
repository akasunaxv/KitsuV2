import {classeRarete} from './puissance.mjs';
const number=(v,d=null)=>Number.isSafeInteger(v)&&v>=0?v:d;
export function personalCollection(G,s){
 if(!G?.CHAR_BY_ID||!s?.owned||typeof s.owned!=='object'||Array.isArray(s.owned))return null;
 const cards=[];
 for(const [key,count] of Object.entries(s.owned)){
  const id=Number(key),c=G.CHAR_BY_ID[id];if(!c||!number(count)||c.prototype)continue;
  const observed=G.cardRarityForOwner?.(c,s)?.name||c.appearanceRarity||classeRarete(c);
  const rarity=observed==='MR-X'?'MR':observed;if(!['MR','LR-X','LR'].includes(rarity))continue;
  cards.push({id,name:c.n,rarity,count,level:number(s.lv?.[id]?.l??s.lv?.[id],1),stars:number(s.stars?.[id],0),awakened:observed.endsWith('-X')||!!c.awakenX||!!G.cardIsAwakened?.(s,id)});
 }
 const owners=new Map();
 for(const [id,slots] of Object.entries(s.gear?.eq||{}))if(Array.isArray(slots)&&number(+id)>0)slots.forEach((uid,i)=>{if(uid!=null&&uid!=='')owners.set(String(uid),{cardId:+id,slot:i+1})});
 const modules=Array.isArray(s.gear?.items)?s.gear.items.filter(m=>m&&(typeof m.id==='string'&&/^[a-z0-9_-]{1,80}$/i.test(m.id)||Number.isSafeInteger(m.id))).map(m=>({id:m.id,name:G.GEAR_BY_ID?.[m.id]?.name??null,rarity:number(m.r),level:number(m.lv),equipped:owners.get(String(m.uid))||null})):null;
 return {format:'KitsuV2-personal-collection',schema:1,source:'local-save',sourceTime:number(s.t),cards:cards.sort((a,b)=>a.id-b.id),moduleCount:modules?.length??null,modules};
}
export function keepCalculation(save,existing,force=false){
 if(!save?.owned||!Object.values(save.owned).some(x=>Number(x)>0))throw Error('Importe ta collection avant de lancer ce calcul.');
 const palier=(number(save.rb?.n,0))+1;
 if(palier>20)throw Error('Le moteur ne prend pas en charge ce palier de simulation.');
 if(!force&&existing?.suivant&&!existing.provisional&&existing.palier===palier)return null;
 return {palier,raretes:'MR,LR-X,LR',niveaux:'actuel',difficultes:'toutes',specialistes:0,v2:{roster:'owned',kind:'stock',mode:'quick',trials:64,replay:true}};
}
