const supported=new Set(['optimisationV2','bench','tour','raid','cauchemar3','entrainer','equipes','imitation','conseils','diagnostic3']);
export function queue({read,save,busy,start,profile}){
 let items=read()||[],running=false,error='';
 const state=()=>({items:items.map(x=>x.action),running,error});
 function persist(next){save(next);items=next}
 function pump(){
  if(!running||busy())return;
  if(!items.length){running=false;return}
  const item=items[0];
  try{
   if(!supported.has(item.action)||item.profile!==profile())throw Error('Profil modifié. Retire les tâches obsolètes.');
   start(item.action,item.options);persist(items.slice(1));
  }catch(e){running=false;error=e.message}
 }
 function command({op,action,options={},index,to}){
  if(op==='add'){
   if(!supported.has(action)||items.length>=24||JSON.stringify(options).length>(action==='optimisationV2'?12000:4096))throw Error('Action ou paramètres invalides');
   persist([...items,{action,options,profile:profile()}]);
  }else if(op==='move'&&Number.isInteger(index)&&Number.isInteger(to)&&index>=0&&index<items.length&&to>=0&&to<items.length){
   const next=items.slice();next.splice(to,0,...next.splice(index,1));persist(next);
  }else if(op==='remove'&&Number.isInteger(index)&&index>=0&&index<items.length)persist(items.filter((_,i)=>i!==index));
  else if(op==='pause')running=false;
  else if(op==='run'){running=true;error='';pump()}
  else throw Error('Commande inconnue');
  return state();
 }
 function finish(code,paused){
  if(code!==0||paused){running=false;error=paused?'Calcul en pause':'Calcul interrompu'}
  else pump();
 }
 return {command,state,finish};
}
