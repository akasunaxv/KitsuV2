import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import updaterModule from '../src/updater.cjs';
import coachModule from '../src/coach-version.cjs';
const {attach}=updaterModule,{coachStatus,coachUrl}=coachModule;
test('Vérification bloquée : délai maximal, bouton de nouveau disponible, réessai',async()=>{
 const u=new EventEmitter(),states=[];
 u.checkForUpdates=()=>new Promise(()=>{});
 const api=attach(u,x=>states.push(x),true,{checkTimeout:8});
 await api.check();
 assert.equal(states.at(-1).phase,'error');
 assert.match(states.at(-1).update,/Vérification trop longue/);
 u.checkForUpdates=async()=>{u.emit('update-not-available');return {}};
 await api.check();
 assert.equal(states.at(-1).phase,'idle');
});
test('Coach : ancienne version active, ancienne version déconnectée et version plus récente',()=>{
 const now=200000;
 assert.deepEqual(coachStatus('6.10.3',{v:'6.9.2',t:now-1000},now),{script:'6.9.2',lastScript:'6.9.2',status:'update-script'});
 assert.deepEqual(coachStatus('6.10.3',{v:'6.9.2',t:now-150001},now),{script:null,lastScript:'6.9.2',status:'absent'});
 assert.equal(coachStatus('6.10.3',{v:'6.10.3',t:now},now).status,'compatible');
 assert.equal(coachStatus('6.10.3',{v:'6.10.4',t:now},now).status,'update-app');
 assert.equal(coachUrl('6.10.3'),'https://github.com/akasunaxv/KitsuV2/releases/download/v6.10.3/coach-classique.user.js');
});

test('Le Coach stable reste associé à sa version publiée',()=>{
 for(const version of ['6.13.1','6.13.2','6.13.3'])
  assert.equal(coachUrl(version),'https://github.com/akasunaxv/KitsuV2/releases/download/v'+version+'/coach-classique.user.js');
});

test('Un relais détecté ne déclare pas les conseils actifs',()=>{
 const t=200000,version='6.13.10',relay={v:version,t};
 assert.deepEqual(coachStatus(version,null,t,relay),{script:version,lastScript:version,status:'relay-only'});
 assert.equal(coachStatus(version,{v:'6.13.9',t},t,relay).status,'relay-only');
 assert.equal(coachStatus(version,{v:version,t},t,relay).status,'compatible');
 assert.equal(coachStatus(version,null,t,{v:'6.13.9',t}).status,'update-script');
 assert.equal(coachStatus(version,null,t+150000,relay).status,'absent');
});
