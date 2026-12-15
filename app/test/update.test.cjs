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
