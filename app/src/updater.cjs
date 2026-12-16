function attach(updater,notify,packaged){
 let phase='idle',version='';
 function show(next,update,extra={}){
  phase=next;notify({phase,update,availableVersion:version||null,progress:null,...extra});
 }
 updater.autoDownload=true;
 updater.autoInstallOnAppQuit=true;
 updater.on('update-available',i=>{
  version=i.version;
  const notes=Array.isArray(i.releaseNotes)?i.releaseNotes.map(n=>n.note).join('\n'):i.releaseNotes;
  show('download','Téléchargement de la v'+version,{notes:String(notes||'').replace(/<[^>]*>/g,' ').slice(0,2400),progress:0});
 });
 updater.on('download-progress',p=>{
  if(phase!=='download')return;
  const progress=Math.max(0,Math.min(100,Math.round(p.percent)||0));
  show('download','v'+version+' · '+progress+' %',{progress});
 });
 updater.on('update-not-available',()=>{version='';show('idle','Application à jour',{notes:''});});
 updater.on('update-downloaded',i=>{
  version=i.version;
  show('ready','v'+version+' prête · installation à la fermeture',{progress:100});
 });
 const fail=()=>show('error','Mise à jour automatique impossible. Réessaie ou télécharge l’installateur depuis GitHub.');
 updater.on('error',fail);
 return {
  async check(){
   if(!packaged)return show('idle','Développement local');
   if(!['idle','error'].includes(phase))return;
   show('checking','Vérification en cours…',{notes:''});
   try{
    const result=await updater.checkForUpdates();
    if(result?.downloadPromise)await result.downloadPromise;
    if(phase==='checking'||phase==='download')fail();
   }catch{if(phase!=='ready')fail()}
  },
  install(){
   if(!packaged||phase!=='ready')return false;
   show('installing','Installation de la v'+version+'…');
   try{updater.quitAndInstall(false,true);return true}catch{fail();return false}
  }
 };
}
module.exports={attach};
