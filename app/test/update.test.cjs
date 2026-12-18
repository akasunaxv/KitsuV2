const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events');
const {attach}=require('../src/updater.cjs');
test('Installation uniquement après téléchargement, sans double lancement',async()=>{
 const api=new EventEmitter(),events=[],starts=[];
 api.checkForUpdates=async()=>{api.emit('update-available',{version:'9',releaseNotes:'<p>Notes</p>'});api.emit('download-progress',{percent:49.9});api.emit('update-downloaded',{version:'9'})};
 api.quitAndInstall=(...a)=>starts.push(a);
 const ctrl=attach(api,s=>events.push(s),true);
 assert.equal(ctrl.install(),false);await ctrl.check();await ctrl.check();
 assert.equal(events[1].notes,' Notes ');assert.equal(events[2].progress,50);
 assert.equal(events.at(-1).phase,'ready');
 assert.ok(ctrl.install());assert.equal(ctrl.install(),false);assert.deepEqual(starts,[[false,true]]);
});
test('Échec réseau et vérification relançable',async()=>{
 const api=new EventEmitter(),log=[];const ctrl=attach(api,s=>log.push(s.phase),true);
 api.checkForUpdates=async()=>{throw Error()};await ctrl.check();assert.equal(ctrl.install(),false);
 api.checkForUpdates=async()=>api.emit('update-not-available');await ctrl.check();assert.deepEqual(log,['checking','error','checking','idle']);
});

test('Téléchargement automatique et installation différée à la fermeture',()=>{
 const api=new EventEmitter();
 attach(api,()=>{},true);
 assert.equal(api.autoDownload,true);
 assert.equal(api.autoInstallOnAppQuit,true);
 assert.equal(api.disableDifferentialDownload,true);
 assert.equal(api.disableWebInstaller,true);
});

test('Le canal stable résout directement le manifeste et son installateur', async()=>{
 const {GenericProvider}=require('electron-updater/out/providers/GenericProvider.js');
 const config=require('../package.json').build.publish[0];
 const base='https://github.com/akasunaxv/KitsuV2/releases/latest/download/';
 const filename='KitsuV2-Setup-7.0.0.exe';
 const checksum=Buffer.alloc(64,7).toString('base64');
 const manifest=`version: 7.0.0\nfiles:\n  - url: ${filename}\n    sha512: ${checksum}\n`;
 assert.deepEqual(config,{provider:'generic',url:base,channel:'latest'});
 const provider=new GenericProvider(config,{isAddNoCacheQuery:true},{platform:'win32',isUseMultipleRangeRequest:false});
 let requests=0;
 provider.httpRequest=async url=>{
  assert.equal(url.origin+url.pathname,base+'latest.yml');
  assert.ok(url.search.length>0,'la vérification doit éviter une réponse mise en cache');
  requests++;return manifest;
 };
 const info=await provider.getLatestVersion();
 assert.equal(requests,1);assert.equal(info.version,'7.0.0');
 const [file]=provider.resolveFiles(info);
 assert.equal(file.url.href,base+filename);assert.equal(file.info.sha512,checksum);
});
