// Patch snapshots contain only native declarative definitions, not personal inventory or scores.
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,writeFileSync,renameSync,rmSync} from 'node:fs';
import {join} from 'node:path';
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sort=(a,b)=>a[0].localeCompare(b[0]);
const entry=(kind,id,value)=>[kind+':'+id,sha(value)];
export function nativeSnapshot(graph,mechanics){
 if(graph?.rosterMode!=='global'||mechanics?.roster!=='global'||graph.version!==mechanics.patch||!graph.version)throw Error('Catalogue global natif nécessaire');
 const entries=[];
 for(const c of graph.cards)entries.push(entry('card',c.id,[c.name,c.rarity,c.series,c.base,c.stats,(c.abilities||[]).map(a=>[a.key,a.name,a.description]).sort((a,b)=>a[0].localeCompare(b[0]))]));
 for(const m of mechanics.modules)entries.push(entry('module',m.id+':'+m.grade,[m.name,m.description,m.passive,m.levelCap]));
 for(const l of mechanics.collectives)entries.push(entry('collective',l.key,[l.name,l.stat,l.pct,l.cardIds]));
 entries.sort(sort);
 return {schema:1,patch:graph.version,entries,hash:sha(entries)};
}
export function diffSnapshots(previous,current){
 if(!previous)return {state:'first',previous:null,patch:current.patch,added:0,removed:0,changed:0,changes:[],invalidates:false};
 const a=new Map(previous.entries),b=new Map(current.entries),changes=[];
 for(const [key,value] of b){if(!a.has(key))changes.push({key,type:'added'});else if(a.get(key)!==value)changes.push({key,type:'changed'});}
 for(const key of a.keys())if(!b.has(key))changes.push({key,type:'removed'});
 const count=t=>changes.filter(c=>c.type===t).length;
 return {state:previous.patch===current.patch?(changes.length?'same-patch-drift':'unchanged'):'new-patch',previous:previous.patch,patch:current.patch,
  added:count('added'),removed:count('removed'),changed:count('changed'),changes:changes.slice(0,200),invalidates:previous.patch!==current.patch||changes.length>0};
}
export function recordNativeSnapshot(dir,graph,mechanics){
 const current=nativeSnapshot(graph,mechanics),path=join(dir,'native-patches-v1.json');
 let store={schema:1,current:null,previous:null,change:null};
 if(existsSync(path)){
  store=JSON.parse(readFileSync(path,'utf8'));
  if(store?.schema!==1||!Array.isArray(store.current?.entries))throw Error('Historique patch incompatible : fichier conservé');
 }
 if(store.current?.patch===current.patch&&store.current?.hash===current.hash)return store.change;
 const change={...diffSnapshots(store.current,current),observedAt:Date.now(),catalogueHash:current.hash};
 // Preserve same-patch drift as a warning, and do not reactivate old evidence on patch rollback.
 const history=[change,...(Array.isArray(store.history)?store.history:store.change?[store.change]:[])].slice(0,30);
 const next={schema:1,current,previous:store.current,change,history};
 mkdirSync(dir,{recursive:true});
 try{writeFileSync(path+'.new',JSON.stringify(next),{mode:0o600});renameSync(path+'.new',path)}
 finally{rmSync(path+'.new',{force:true})}
 return change;
}
export function readPatchChange(dir){
 const path=join(dir,'native-patches-v1.json');
 if(!existsSync(path))return null;
 const x=JSON.parse(readFileSync(path,'utf8'));
 if(x?.schema!==1)throw Error('Historique patch incompatible');
 return x.change??null;
}
