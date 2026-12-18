// Windows CI only. No user save or token. Never launch the downloaded file.
const {app}=require('electron');
const {join}=require('node:path');
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const assert=require('node:assert/strict');
const version=require('./package.json').version;
const {attach}=require('./src/updater.cjs');
const root='https://github.com/akasunaxv/KitsuV2/releases/download/v'+version+'/';
const checksum=b=>createHash('sha512').update(b).digest('base64');
const path=join(__dirname,'dev-app-update.yml');
fs.writeFileSync(path,'provider: github\nowner: akasunaxv\nrepo: KitsuV2\nupdaterCacheDirName: kitsuv2-test\n');
app.setVersion('6.9.8');
app.whenReady().then(async()=>{
 const {autoUpdater:u}=require('electron-updater');
 u.forceDevUpdateConfig=true;
 u.updateConfigPath=path;
 u.logger=console;
 u.on('error',err=>console.error(err.message));
 let status,file;
 u.on('update-downloaded',info=>{file=info.downloadedFile});
 const controller=attach(u,x=>{status=x},true);
 u.autoInstallOnAppQuit=false;
 await controller.check();
 assert.equal(status.phase,'ready',status.update);
 assert.equal(status.availableVersion,version);
 const bytes=fs.readFileSync(file);
 const response=await fetch(root+'latest.yml');
 assert.ok(response.ok);
 const manifest=await response.text();
 assert.ok(manifest.includes('KitsuV2-Setup-'+version+'.exe'));
 assert.ok(manifest.includes(checksum(bytes)));
 for(const name of ['coach-classique.user.js','kitsu_v2.user.js','kitsu_ai.user.js']){
  const remote=await fetch(root+name);
  assert.ok(remote.ok,name);
  const downloaded=Buffer.from(await remote.arrayBuffer());
  const generated=fs.readFileSync(join(__dirname,'..',name));
  assert.equal(checksum(downloaded),checksum(generated),name+' · SHA-512 des octets exacts');
 }
 fs.writeFileSync('verified-download.txt',version+' · '+bytes.length+' octets · SHA-512 vérifié · 3 scripts conformes');
 app.exit(0);
}).catch(e=>{console.error(e);app.exit(1)});
