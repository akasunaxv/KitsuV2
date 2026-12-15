import {readFileSync,writeFileSync,renameSync,existsSync,rmSync} from 'node:fs';
export function compare(previous,current){
 const a=previous?.modulesV2,b=current.modulesV2;
 if(!a?.manifest||!b?.manifest||!Array.isArray(a.worlds))return null;
 const fields=['algorithm','version','ai','sigG','fingerprint','gear','kind','n','mode','cap','levels','rarities','validationSeed','fights'];
 const changed=fields.filter(k=>JSON.stringify(a.manifest[k])!==JSON.stringify(b.manifest[k]));
 if(changed.length)return {date:previous.date,changed};
 const scores=worlds=>worlds.reduce((sum,w)=>({points:sum.points+w.points,safe:sum.safe+w.safe,total:sum.total+w.total}),{points:0,safe:0,total:0});
 const before=scores(a.worlds),after=scores(b.worlds);
 if(!after.total||after.total!==before.total)return null;
 return {date:previous.date,changed,delta:after.safe-before.safe,deltaPct:100*(after.points-before.points)/(after.total*b.n)};
}
export function storeReport(file,data){
 const stage=file+'.new',backup=file+'.previous';
 let previous;
 if(existsSync(file)){
  try{previous=JSON.parse(readFileSync(file,'utf8'))}catch{/* Never replace the backup with invalid text. */}
 }
 if(previous?.version&&data.modulesV2)data.modulesV2.comparison=compare(previous,data);
 const body=JSON.stringify(data);
 try{
  writeFileSync(stage,body,{mode:0o600});
  if(previous?.version){
   writeFileSync(backup+'.new',JSON.stringify(previous),{mode:0o600});
   renameSync(backup+'.new',backup);
  }
  renameSync(stage,file);
 }finally{
  rmSync(stage,{force:true});rmSync(backup+'.new',{force:true});
 }
}
