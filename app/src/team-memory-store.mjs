import {readFileSync,writeFileSync,mkdirSync,renameSync,rmSync} from 'node:fs';
import {dirname} from 'node:path';
import {MEMORY_VERSION,remember,validRecord} from './team-memory.mjs';
// This file is local to the account, never sent to the shared simulation base.
export function readMemory(file,engine,fingerprint){
 try{
  const x=JSON.parse(readFileSync(file,'utf8'));
  if(x.schema!==MEMORY_VERSION||x.engine!==engine||x.fingerprint!==fingerprint)return [];
  return (Array.isArray(x.records)?x.records:[]).filter(validRecord).slice(0,128);
 }catch{return [];}
}
export function writeMemory(file,engine,fingerprint,record){
 if(!validRecord(record))return false;
 const records=remember(readMemory(file,engine,fingerprint),record),stage=file+'.new';
 mkdirSync(dirname(file),{recursive:true});
 try{
  writeFileSync(stage,JSON.stringify({schema:MEMORY_VERSION,engine,fingerprint,records}),{mode:0o600});
  renameSync(stage,file);
 }finally{rmSync(stage,{force:true});}
 return true;
}
