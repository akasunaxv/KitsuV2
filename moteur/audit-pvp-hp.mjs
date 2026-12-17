// Read-only audit of the actual downloaded game assets, not KitsuV2's simulator.
import {createHash} from 'node:crypto';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const sha=s=>createHash('sha256').update(s).digest('hex');
const rules=[
 ['explicit-pvp-hp-name',/\b(?:PVP|ARENA|RANKED)[_$a-z0-9]*(?:HP|HEALTH|LIFE)[_$a-z0-9]*\b|\b(?:HP|HEALTH|LIFE)[_$a-z0-9]*(?:PVP|ARENA|RANKED)[_$a-z0-9]*\b/gi],
 ['hp-arithmetic',/\b(?:maxHp|maxHP|hpMax|hp|health|maxHealth)\s*(?:\*=\s*(?:\d+(?:\.\d+)?|[\w$]+)|[:=]\s*[^;{}\n]{0,80}?\s*\*\s*(?:\d+(?:\.\d+)?|[\w$]+))/gi],
 ['factor-before-hp',/\b\d+(?:\.\d+)?\s*\*\s*[\w$]+\.(?:maxHp|maxHP|hpMax|hp|health|maxHealth)\b/gi],
 ['match-initialization',/\b(?:winnerTeam|startRanked|rankedMatch|createMatch|pvpMatch|arenaMatch|setupPvp|setupArena|initialUnits)\b/gi]
];
export function scanArenaHpAsset(source,file){
 const matches=[],seen=new Set();
 for(const [kind,pattern] of rules){
  const found=[...source.matchAll(pattern)];
  const ranked=found.map(m=>{
   const offset=m.index,context=source.slice(Math.max(0,offset-220),offset+m[0].length+220);
   const pvp=/\b(?:pvp|arena|ranked|winnerTeam|matchId)\b/i.test(context);
   return {kind,offset,match:m[0],pvpNearby:pvp,context};
  }).sort((a,b)=>Number(b.pvpNearby)-Number(a.pvpNearby)||a.offset-b.offset);
  for(const row of ranked.slice(0,30)){
   const key=row.kind+':'+row.offset;if(seen.has(key))continue;seen.add(key);matches.push(row);
  }
 }
 return {file,sha256:sha(source),bytes:Buffer.byteLength(source),matches};
}
export function auditArenaHp(engineRoot){
 const version=readFileSync(join(engineRoot,'current.txt'),'utf8').trim();
 if(!/^[a-zA-Z0-9_-]+$/.test(version))throw Error('Invalid active engine version');
 const dir=join(engineRoot,version),manifest=JSON.parse(readFileSync(join(dir,'manifest.json'),'utf8'));
 if(manifest.version!==version)throw Error('Manifest/version mismatch');
 const assets=join(dir,'assets');
 const files=readdirSync(assets).filter(name=>name.endsWith('.js')&&!name.endsWith('.memo.js')).sort();
 if(!files.length)throw Error('No downloaded JS assets');
 const reports=files.map(file=>scanArenaHpAsset(readFileSync(join(assets,file),'utf8'),file));
 return {version,mainAsset:manifest.dom,assetsScanned:files.length,
  status:'source-candidates-only',verifiedMultiplier:null,
  files:reports.filter(r=>r.matches.length),assetHashes:reports.map(({file,sha256,bytes})=>({file,sha256,bytes})),
  note:'Source matches are not proof of the server ranked rule. Trace the authoritative initialization and compare identical real configurations.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{
  const fallback=process.env.APPDATA?join(process.env.APPDATA,'KitsuV2','classique','engine'):null;
  const root=process.argv[2]||(process.env.KITSU_DATA?join(process.env.KITSU_DATA,'engine'):fallback);
  if(!root||!existsSync(join(root,'current.txt')))throw Error('Pass the installed engine directory containing current.txt');
  console.log(JSON.stringify(auditArenaHp(root),null,2));
 }catch(e){console.error(e.message);process.exitCode=1;}
}
