function attach(updater,notify,packaged,{checkTimeout=15000}={}){
 let phase='idle',version='',pending=false;
 function show(next,update,extra={}){
  phase=next;notify({phase,update,availableVersion:version||null,progress:null,...extra});
 }
 // GitHub assets may not support byte ranges. Keep native SHA-512 verification.
 updater.disableDifferentialDownload=true;
 updater.disableWebInstaller=true;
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
 function fail(e){
  if(phase==='error'||phase==='ready')return;
  const code=String(e?.code||'');
  const cause=/CHECKSUM|SIGNATURE/.test(code)?'Intégrité non vérifiée. Installation bloquée.':
   code==='CHECK_TIMEOUT'?'Vérification trop longue ou GitHub inaccessible.':code==='ENOSPC'?'Espace disque insuffisant.':phase==='installing'?'Installation interrompue.':'Mise à jour automatique impossible.';
  show('error',cause+' Réessaie ou télécharge l’installateur depuis GitHub.');
 }
 updater.on('error',fail);
 updater.on('update-cancelled',fail);
 return {
  async check(){
   if(!packaged)return show('idle','Développement local');
   if(pending||!['idle','error'].includes(phase))return;
   pending=true;
   show('checking','Vérification en cours…',{notes:''});
   let timer;
   try{
    const request=Promise.resolve().then(()=>updater.checkForUpdates());
    // Observe late download rejections even if the network check has timed out.
    request.then(r=>r?.downloadPromise?.catch(()=>{}),()=>{});
    const result=await Promise.race([request,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Object.assign(Error('Vérification expirée'),{code:'CHECK_TIMEOUT'})),checkTimeout)})]);
    clearTimeout(timer);
    if(result?.downloadPromise)await result.downloadPromise;
    if(phase==='checking'||phase==='download')fail();
   }catch(e){fail(e)}finally{clearTimeout(timer);pending=false}
  },
  install(){
   if(!packaged||phase!=='ready')return false;
   show('installing','Installation de la v'+version+'…');
   try{updater.quitAndInstall(false,true);return phase==='installing'}catch(e){fail(e);return false}
  }
 };
}
module.exports={attach};
