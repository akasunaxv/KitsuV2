import {readFileSync,writeFileSync,renameSync,existsSync,rmSync} from 'node:fs';
export function compare(previous,current){
 const a=previous?.modulesV2,b=current.modulesV2;
 if(!a?.manifest||!b?.manifest||!Array.isArray(a.worlds))return null;
 const fields=['algorithm','version','ai','sigG','fingerprint','gear','kind','n','mode','cap','levels','rarities','validationSeed','fights','pool','eligible','selection'];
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
 if(previous?.version&&data.modulesV2){
  const result=data.modulesV2;
  result.comparison=compare(previous,data);
  if(previous.modulesV2?.fingerprint===result.fingerprint){
   const {manifest,n,worlds,history=[]}=previous.modulesV2;
   if(manifest&&Array.isArray(worlds)&&Array.isArray(history)){
    const compact={date:previous.date,modulesV2:{manifest,n,worlds:worlds.map(({total,safe,points})=>({total,safe,points}))}};
    result.history=[compact,...history].slice(0,8);
    result.changes=result.history.map(h=>compare(h,data)).filter(x=>x&&!x.changed.length);
   }
  }
 }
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

export function fightGuide(report,fid,profile,version){
 const data=report?.modulesV2;
 if(!profile||data?.fingerprint!==profile||report.version!==version)return null;
 for(const world of data.worlds){
  const row=world.details.find(x=>x.f===fid);
  if(!row)continue;
  const pack=(cards,points)=>({points,team:cards.map(c=>({id:c.id,level:c.lv,
   gear:c.gear.map(g=>g.name+' '+g.grade+' +'+g.lv),links:c.lk||[]}))});
  const a=row.alternative,alt=a&&world.byDifficulty.find(x=>x.k===row.k)?.alternatives?.[a.choice];
  const study=world.studies?.find(x=>x.k===row.k);
  const tactic=study&&study.active!=='auto'&&row.points*10<9*data.n?study.label:null;
  return {...(tactic?{tactic}:{}),n:data.n,kind:data.kind,...(a?.control!=null?{control:a.control,strong:a.strong,rescue:!!a.rescue}:{}),main:pack(world.cards,row.points),alternative:alt?pack(alt,a.points):null};
 }
 return null;
}

export function guideChoices(plan){
 if(!plan)return [];
 const main=plan.main,alt=plan.alternative;
 return (plan.strong&&alt&&alt.points>plan.control&&alt.points*10>=9*plan.n?[alt,main]:[main,alt]).filter(Boolean);
}
