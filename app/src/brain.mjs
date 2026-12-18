import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

// v1 graphs contain unverified legacy simulation statistics. Never restore them as trusted memory.
export const BRAIN_SCHEMA=2;
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const readJson=file=>{try{return JSON.parse(readFileSync(file,'utf8'))}catch{return null}};
const safeName=value=>String(value||'owned').replace(/[^a-z0-9_-]/gi,'_').slice(0,48)||'owned';
const text=(...values)=>values.find(x=>typeof x==='string'&&x.trim())?.trim()||'';
const finite=value=>value!=null&&value!==''&&Number.isFinite(Number(value))?Number(value):null;
const seriesOf=c=>{
 const x=c?.seriesKey??c?.series??c?.serie??c?.franchise??null;
 if(typeof x==='string'||typeof x==='number')return String(x);
 return x?.id??x?.name??x?.n??null;
};
const rarityOf=c=>{
 if(['MR','LR-X','LR','UR-X','UR','SSR-X','SSR'].includes(c?.appearanceRarity))return c.appearanceRarity;
 return c?.r==='M'?(c.awakenX?'LR-X':'LR'):c?.r==='L'?(c.awakenX?'UR-X':'UR'):c?.r==='E'?(c.awakenX?'SSR-X':'SSR'):c?.r||'Inconnue';
};
function safeValue(value,depth=0,seen=new WeakSet()){
 if(value==null||typeof value==='boolean'||typeof value==='number')return value;
 if(typeof value==='string')return value.slice(0,1200);
 if(typeof value==='function'||typeof value==='undefined'||depth>5)return undefined;
 if(typeof value!=='object')return String(value);
 if(seen.has(value))return '[cycle]';
 seen.add(value);
 let out;
 if(Array.isArray(value))out=value.slice(0,80).map(x=>safeValue(x,depth+1,seen)).filter(x=>x!==undefined);
 else{
  out={};
  for(const [key,item] of Object.entries(value).slice(0,80)){
   if(/^(?:__proto__|prototype|constructor)$/i.test(key))continue;
   const next=safeValue(item,depth+1,seen);if(next!==undefined)out[key]=next;
  }
 }
 seen.delete(value);return out;
}
function abilityRows(kit){
 const rows=[],seen=new Set(),trigger=/(passive|skill|ability|technique|ult|basic|normal|trait|passif|competence|effect)/i;
 const visit=(value,path='',depth=0)=>{
  if(value==null||depth>5||rows.length>=24)return;
  if(Array.isArray(value)){value.slice(0,24).forEach((v,i)=>visit(v,path+'['+i+']',depth+1));return}
  if(typeof value!=='object')return;
  const name=text(value.name,value.n,value.title,value.label,value.nom);
  const description=text(value.description,value.desc,value.pdesc,value.text,value.effectText,value.tooltip,value.effet);
  if(name||description){
   const key=hash([path,name,description]).slice(0,18);
   if(!seen.has(key)){seen.add(key);rows.push({key,name:name||path.split('.').at(-1)||'Capacité',type:path.split('.').at(-1)||'capacité',description:description||'',data:safeValue(value)})}
  }
  for(const [key,child] of Object.entries(value)){
   if(trigger.test(key)||typeof child==='object')visit(child,path?path+'.'+key:key,depth+1);
  }
 };
 visit(kit);
 return rows;
}
const pair=(a,b)=>Number(a)<Number(b)?[Number(a),Number(b)]:[Number(b),Number(a)];

export function buildKnowledgeGraph({G,B=null,SAVE={},ids=[],rosterMode='owned',report=null,version=null,signature=null}={}){
 if(!G?.CHAR_BY_ID)throw Error('Catalogue natif indisponible pour le cerveau Kitsu.');
 if(!['owned','global'].includes(rosterMode))throw Error('Catalogue Brain invalide.');
 if(rosterMode==='global')SAVE={};
 // Historical campaign results are quarantined; native catalogue only.
 report=null;
 const rarity=id=>{
  const c=G.CHAR_BY_ID[id];
  if(rosterMode==='owned')try{return G.cardRarityForOwner?.(c,SAVE)?.name||rarityOf(c)}catch{}
  return rarityOf(c);
 };
 const chosen=[...new Set((ids.length?ids:Object.keys(G.CHAR_BY_ID).map(Number)).map(Number))]
  .filter(id=>Number.isSafeInteger(id)&&id>0&&G.CHAR_BY_ID[id]&&!G.CHAR_BY_ID[id].prototype&&
    (rosterMode==='global'||Number(SAVE.owned?.[id])>0)&&['MR','LR-X','LR'].includes(rarity(id))).sort((a,b)=>a-b);
 const chosenSet=new Set(chosen),baseToIds=new Map(),cards=[],nodes=[],edges=[],edgeIndex=new Map(),nodeIndex=new Set(),seriesGroups=new Map(),linkGroups=new Map(),gearById=new Map();
 const addNode=node=>{if(!nodeIndex.has(node.key)){nodeIndex.add(node.key);nodes.push(node)}return node};
 const addEdge=(from,to,type,label='',weight=1,source='native',extra={})=>{
  if(!from||!to||from===to)return;
  const key=JSON.stringify([[from,to].sort(),type,label,source]);const old=edgeIndex.get(key);
  if(old){old.weight+=Math.max(0,Number(weight)||0);old.observations++;return}
  const edge={from,to,type,label,weight:Math.max(0,Number(weight)||0),source,observations:1,...extra};
  edgeIndex.set(key,edge);edges.push(edge);
 };
 const cardById=new Map();
 for(const id of chosen){
  const c=G.CHAR_BY_ID[id],base=Number(G.baseCardId?.(id)??id),series=seriesOf(c);
  const group=baseToIds.get(base)||[];group.push(id);baseToIds.set(base,group);
  let kit=null,passive=null;
  try{kit=B?.kitOf?.({id})}catch{}
  kit=kit??B?.KITS?.[id]??B?.KITS?.[String(id)]??c.kit??c.skills??null;
  try{passive=G.passiveOf?.(id)}catch{}
  passive=passive??c.passives??c.passive??c.passiveIds??c.passiveId??null;
  const resolvePassive=p=>{
   if(typeof p==='string'||typeof p==='number'){
    const def=G.PASSIVES?.[String(p)];
    return def&&typeof def==='object'?{...def,name:text(def.name,def.n,String(p)),nativePassiveId:String(p)}:{name:String(p),nativePassiveId:String(p)};
   }
   if(!p||typeof p!=='object')return null;
   const key=p.id??p.key??p.passiveId,def=key!=null?G.PASSIVES?.[String(key)]:null;
   return def&&typeof def==='object'?{...def,...p,name:text(p.name,def.name,def.n,String(key)),nativePassiveId:String(key)}:p;
  };
  const passives=(Array.isArray(passive)?passive:passive==null?[]:[passive]).map(resolvePassive).filter(Boolean);
  const abilities=abilityRows({passives,kit});
  const stats={};
  for(const key of ['hp','maxHp','atk','def','spd','crit','energy','pw','power']){
   const value=finite(c[key]??c.stats?.[key]);if(value!=null)stats[key]=value;
  }
  const node=addNode({key:'card:'+id,id,kind:'card',name:text(c.n,c.name,String(id)),rarity:rarity(id),base,
   series:series==null?null:String(series),image:c.img||null,owned:Number(SAVE.owned?.[id]||0)>0,
   level:Number(SAVE.lv?.[id]?.l||SAVE.lv?.[id]||0)||null,stars:Number(SAVE.stars?.[id]||0),
   awakened:!!(SAVE.eveil?.cartes?.map(Number).includes(id)||c.awakenX),stats,abilities,
   kit:safeValue(kit),modules:[],collectives:[],usage:{teams:0,attempts:0,points:0,wins:0,failures:0,ko:0,late:0},
   failureCauses:{},degree:0});
  cards.push(node);cardById.set(id,node);
  if(series!=null){
   const key=String(series),group=seriesGroups.get(key)||[];group.push(node);seriesGroups.set(key,group);
   addNode({key:'series:'+key,kind:'series',name:key});
   addEdge(node.key,'series:'+key,'franchise',key,1,'native');
  }
  abilities.forEach((ability,index)=>{
   const key='ability:'+id+':'+index;
   addNode({key,kind:'ability',name:ability.name,description:ability.description,owner:id,type:ability.type,data:ability.data});
   addEdge(node.key,key,'ability',ability.name,1,'native');
  });
 }
 for(const [key,group] of seriesGroups){
  const sorted=group.slice().sort((a,b)=>a.id-b.id).slice(0,16);
  for(let i=0;i<sorted.length;i++)for(let j=i+1;j<sorted.length;j++){
   const [a,b]=pair(sorted[i].id,sorted[j].id);
   addEdge('card:'+a,'card:'+b,'series',key,0,'native-affiliation',{a,b,causal:false});
  }
 }
 const links=Array.isArray(G.LINKS)?G.LINKS:[];
 for(const link of links){
  if(!Array.isArray(link?.ids))continue;
  const idsForLink=[...new Set(link.ids.map(Number))],name=text(link.name,G.linkKey?.(link),'Collectif');
  const key='collective:'+hash([name,idsForLink]).slice(0,18),pct=finite(link.pct)||0;
  addNode({key,kind:'collective',name,series:link.series||null,stat:link.stat||null,pct,cardIds:idsForLink});
  for(const base of idsForLink){
   const variants=baseToIds.get(base)||[];
   for(const id of variants){const card=cardById.get(id);if(card){card.collectives.push({key,name,stat:link.stat||null,pct});addEdge(card.key,key,'collective-membership',name,0,'native-declaration',{causal:false,requiresValidation:true});}}
  }
  const pools=idsForLink.map(base=>baseToIds.get(base)||[]).filter(x=>x.length);
  for(let i=0;i<pools.length;i++)for(let j=i+1;j<pools.length;j++)for(const a of pools[i])for(const b of pools[j]){
   addEdge('card:'+a,'card:'+b,'collective',name,0,'native-declaration',{a,b,stat:link.stat||null,pct,causal:false,requiresValidation:true});
  }
  linkGroups.set(key,link);
 }
 for(const item of Array.isArray(G.GEAR)?G.GEAR:[]){
  const id=String(item.id??item.key??'');if(!id)continue;
  const key='module:'+id;
  const node=addNode({key,kind:'module',id,name:text(item.name,item.n,item.title,id),description:text(item.desc,item.description),
   rarity:item.rarity??item.r??null,grades:safeValue(item.grade??item.grades??item.ranges),data:safeValue(item)});
  gearById.set(id,node);
 }
 if(rosterMode==='owned'&&Array.isArray(SAVE.gear?.items)){
  const byUid=new Map(SAVE.gear.items.map(m=>[String(m.uid),m]));
  for(const card of cards)for(const uid of SAVE.gear.eq?.[card.id]||[]){
   const item=byUid.get(String(uid)),node=item&&gearById.get(String(item.id));if(!node)continue;
   card.modules.push({key:node.key,id:node.id,name:node.name,grade:item.r??null,level:item.lv??null});
   addEdge(card.key,node.key,'equipped',node.name,0,'owned-configuration',{causal:false});
  }
 }
 const teams=[],diagnostics=[];
 const addTeam=(team,world,metrics={},source='campaign')=>{
  const teamIds=team.map(c=>Number(typeof c==='object'?c.id:c)).filter(id=>chosenSet.has(id));
  if(teamIds.length!==3||new Set(teamIds).size!==3)return;
  const sorted=teamIds.slice().sort((a,b)=>a-b),key='team:'+world+':'+sorted.join('-');
  const entry={key,kind:'team',name:sorted.map(id=>cardById.get(id)?.name||String(id)).join(' / '),ids:sorted,world,
   score:finite(metrics.points),attempts:finite(metrics.attempts),safe:finite(metrics.safe),source};
  addNode(entry);teams.push(entry);
  for(const id of sorted)addEdge(key,'card:'+id,'member','Membre',1,source);
  const weight=metrics.attempts>0?Math.max(.1,(metrics.points||0)/metrics.attempts):1;
  for(let i=0;i<sorted.length;i++)for(let j=i+1;j<sorted.length;j++){
   const [a,b]=pair(sorted[i],sorted[j]);addEdge('card:'+a,'card:'+b,'co-used',world,weight,source,{a,b});
  }
  return {ids:sorted,key};
 };
 const modules=report?.modulesV2;
 for(const world of modules?.worlds||[]){
  const result=addTeam(world.cards||[],world.id,{points:world.points,attempts:world.attempts,safe:world.safe});
  if(result)for(const card of world.cards||[]){
   const node=cardById.get(Number(card.id));if(!node)continue;
   node.usage.teams++;
   for(const item of card.gear||[]){
    const id=String(item.id??'');if(!id)continue;
    const module=gearById.get(id)||addNode({key:'module:'+id,kind:'module',id,name:text(item.name,id),description:item.desc||'',data:safeValue(item)});
    node.modules.push({key:module.key,id,name:module.name,grade:item.grade||item.r||null,level:item.lv||null});
    addEdge(node.key,module.key,'equipped',module.name,1,'campaign');
   }
   for(const lk of card.lk||[]){
    const found=links.find(x=>String(G.linkKey?.(x))===String(lk));
    if(found){
     const key='collective:'+hash([text(found.name,G.linkKey?.(found)),found.ids]).slice(0,18);
     if(node.collectives.some(x=>x.key===key))continue;
     node.collectives.push({key,name:text(found.name,G.linkKey?.(found)),stat:found.stat||null,pct:finite(found.pct)||0});
    }
   }
  }
  const teamIds=result?.ids||[];
  for(const row of world.details||[]){
   const attempts=Number(row.attempts||modules.n||0),points=Number(row.points||0),wins=Number(row.wins||0),ko=Number(row.ko||0),late=Number(row.late||0);
   const rate=attempts?points/attempts:null;
   const cause=rate==null||rate>=.9?null:wins<attempts?'defeat':ko>0?'ko':late>0?'cycle':'unknown';
   for(const id of teamIds){
    const card=cardById.get(id);if(!card)continue;
    card.usage.attempts+=attempts;card.usage.points+=points;card.usage.wins+=wins;
    card.usage.ko+=ko;card.usage.late+=late;
    if(cause){card.usage.failures++;card.failureCauses[cause]=(card.failureCauses[cause]||0)+1}
   }
   if(cause){
    const key='fight:'+world.id+':'+String(row.f);
    addNode({key,kind:'fight',id:String(row.f),name:text(row.title,String(row.f)),world:world.name||world.id,
     difficulty:row.k,cause,rate,attempts,wins,ko,late,boss:!!row.boss});
    addEdge('team:'+world.id+':'+teamIds.slice().sort((a,b)=>a-b).join('-'),key,'failed-at',cause,1-rate,'diagnostic',{cause});
    diagnostics.push({world:world.id,fight:String(row.f),title:text(row.title,String(row.f)),difficulty:row.k,cause,rate,attempts,wins,ko,late,boss:!!row.boss,team:teamIds});
   }
  }
 }
 for(const item of modules?.globalValidated||[]){
  addTeam(item.cards||[],'global-validation',{points:item.points,attempts:item.attempts,safe:item.safe},'validation');
 }
 const degrees=new Map();
 for(const edge of edges)for(const key of [edge.from,edge.to])degrees.set(key,(degrees.get(key)||0)+1);
 for(const node of cards){
  node.degree=degrees.get(node.key)||0;
  node.usage.rate=node.usage.attempts?node.usage.points/node.usage.attempts:null;
 }
 const summary={cards:cards.length,collectives:links.length,abilities:cards.reduce((n,c)=>n+c.abilities.length,0),
  modules:gearById.size,teams:teams.length,diagnostics:diagnostics.length,edges:edges.length,
  owned:cards.filter(c=>c.owned).length,unowned:cards.filter(c=>!c.owned).length};
 return {schema:BRAIN_SCHEMA,version:version||report?.version||null,signature:signature||report?.signatureCombat||null,
  rosterMode,generatedAt:new Date().toISOString(),summary,cards,nodes,edges,teams,diagnostics};
}

function memoryPath(dir,rosterMode){return join(dir,'memory-'+safeName(rosterMode)+'.json')}
// Historical candidates remain on disk but cannot enter the active optimizer.
export function readBrainTeams(){return [];}
export function readBrainGraph(dir,rosterMode='global'){
 const graph=readJson(join(dir,'knowledge-'+safeName(rosterMode)+'.json'));
 return graph?.schema===BRAIN_SCHEMA?graph:null;
}
export function rememberCampaign(dir,graph,report){
 if(!dir||!graph||!report?.modulesV2)return {stored:false,reason:'rapport incomplet'};
 // No current caller can certify these legacy reports. Keep them intact outside Brain.
 return {stored:false,reason:'simulation non validée : mémoire protégée'};

}
export function brainStatus(dir,rosterMode='global'){
 const memory=readJson(memoryPath(dir,rosterMode));
 const graph=readBrainGraph(dir,rosterMode);
 return {ready:!!graph,events:memory?.events||0,teams:Object.keys(memory?.teams||{}).length,
  diagnostics:Object.keys(memory?.diagnostics||{}).length,updatedAt:memory?.updatedAt||null,
  graph:graph?.summary||null,version:graph?.version||null};
}
