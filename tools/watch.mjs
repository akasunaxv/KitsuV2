// Public assets only. Unknown JavaScript is never imported or published.
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {readFileSync,appendFileSync,mkdirSync,writeFileSync} from 'node:fs';
const pins=JSON.parse(readFileSync(new URL('../app/src/pins.json',import.meta.url)));
const digest=x=>createHash('sha256').update(x).digest('hex');
async function get(path){
 const r=await fetch('https://kitsu.games/'+path,{redirect:'error',credentials:'omit',signal:AbortSignal.timeout(25000)});
 if(!r.ok)throw Error('Source publique indisponible · HTTP '+r.status);
 const bytes=Buffer.from(await r.arrayBuffer());
 if(bytes.length>20000000)throw Error('Taille inattendue');
 return bytes;
}
const index=(await get('')).toString();
const publicAssets=[...new Set(Array.from(index.matchAll(/(?:src|href)=["']\/assets\/([\w.-]+\.js)["']/g),x=>x[1]))];
if(!publicAssets.length)throw Error('Catalogue des ressources illisible');
const notes=['# Contrôle du moteur public',''];
const clock=Object.keys(pins).find(x=>x.startsWith('clock-'));
let changed=!publicAssets.includes(clock);
for(const [file,expected] of Object.entries(pins)){
 try{
  const bytes=await get('assets/'+file),valid=digest(bytes)===expected;
  if(valid&&process.env.KV_VERIFIED_ASSETS){
   if(!/^[a-zA-Z0-9._-]+[.]js$/.test(file))throw Error('Nom inattendu');
   mkdirSync(process.env.KV_VERIFIED_ASSETS,{recursive:true});
   writeFileSync(join(process.env.KV_VERIFIED_ASSETS,file),bytes);
  }
  notes.push('- '+file+' · '+(valid?'empreinte conforme':'empreinte modifiée'));
  if(!valid)changed=true;
 }catch{changed=true;notes.push('- '+file+' · ressource indisponible')}
}
if(changed){
 notes.push('','**Vérification humaine nécessaire.** La version épinglée est conservée. Contrôler cartes, passifs, mondes, raids, modules et règles avant toute promotion.');
 const next=publicAssets.find(x=>x.startsWith('clock-'));
 if(next)notes.push('Ressource détectée · '+next);
}else notes.push('','Les empreintes correspondent au moteur validé.');
const summary=notes.join('\n')+'\n';
console.log(summary);
if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,summary);
if(changed)process.exitCode=1;
