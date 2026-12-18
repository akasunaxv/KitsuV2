import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';
import {previewCollection} from '../../moteur/lib/collection-preview.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8').replaceAll('\r\n','\n');
const dock=read('../../coach-dock.browser.js');
test('Collection relay observes only the active owned grid and preserves unknown fields',()=>{
 const source=dock.slice(dock.indexOf('function scanCollectionPreview'),dock.indexOf('  const liveReady'));
 const get=runInNewContext(source+'\nscanCollectionPreview;');
 const {document}=parseHTML('<section id="view-collection"><div id="collModes"><button data-cv-filter="mine" aria-pressed="true"></button></div><div id="collGrid"><div class="card collector-card" data-id="123"><span class="card-rar">MR</span><span class="card-lv">Lv 99</span></div><div class="card collector-card" data-id="999" hidden><span class="card-rar">LR</span></div></div></section>');
 const cards=JSON.parse(JSON.stringify(get(document)));
 assert.deepEqual(cards,[{id:'123',rarete:'MR',niveau:99,etoiles:null}]);
 document.querySelector('#view-collection').setAttribute('hidden','');assert.equal(get(document).length,0);
 document.querySelector('#view-collection').removeAttribute('hidden');document.querySelector('button').setAttribute('aria-pressed','false');assert.equal(get(document).length,0);
});
test('Auto relay validates purpose, catalogue identity and does not generate levels',()=>{
 const c={123:{n:'Fixture',rar:'MR'}};
 const result=previewCollection({format:'inventaire_partiel_non_restauration',cartes:[{id:'123',rarete:'MR'},{id:'123',rarete:'MR'},{id:'124',rarete:'LR'}]},c,x=>x.rar);
 assert.equal(result.importees,1);assert.equal(result.cartes[0].niveau,null);assert.equal(result.cartes[0].etoiles,null);
 assert.throws(()=>previewCollection({owned:{}},c,x=>x.rar));
});
test('Loopback relay rejects missing pair, wrong host and rate-limits without save writes',async()=>{
 const code=read('../../moteur/serveur.mjs');
 const start=code.indexOf("    if(u.pathname==='/relais/collection-visible')");
 const route=code.slice(start,code.indexOf("    if (req.method === 'OPTIONS')",start));
 const writes=[];
 const run=runInNewContext('(async(req,u)=>{'+route.replace("const {previewCollection}=await import('./lib/collection-preview.mjs');", '')+'})',{
  PORT:47124,previewInFlight:false,previewLast:0,validPreviewKey:k=>k==='test-key',
  send:(_r,status,x)=>({status,x}),res:{},previewRequestBody:()=>({format:'inventaire_partiel_non_restauration',cartes:[{id:'123',rarete:'MR'}]}),
  previewCollection,moteur:async()=>{},ENG:{G:{CHAR_BY_ID:{123:{}}}},classeRarete:()=>'MR',previewRelayFile:()=>'collection-relais-apercu.json',
  writePreviewFile:(...args)=>writes.push(args)
 });
 const req={method:'POST',headers:{host:'127.0.0.1:47124','content-type':'application/json'}},url={pathname:'/relais/collection-visible'};
 assert.equal((await run(req,url)).status,403);
 req.headers['x-kitsu-collection-key']='test-key';req.headers.host='external.test';assert.equal((await run(req,url)).status,403);
 req.headers.host='127.0.0.1:47124';req.headers.origin='https://external.test';assert.equal((await run(req,url)).status,403);
 delete req.headers.origin;req.headers['content-length']='300000';assert.equal((await run(req,url)).status,413);
 assert.equal(writes.length,0);
 delete req.headers['content-length'];assert.equal((await run(req,url)).status,200);
 assert.equal(writes[0][0],'collection-relais-apercu.json');
 assert.equal(writes[0][1].cartes[0].id,'123');
 assert.equal((await run(req,url)).status,429);
 assert.match(route,/writePreviewFile\(previewRelayFile\(\)/);
 assert.doesNotMatch(route,/sauvegarde/);
});

test('Ma collection exposes only automatic previews; full backup routes remain separate',()=>{
 const dashboard=read('../src/dashboard.html');
 const server=read('../../moteur/serveur.mjs');
 assert.doesNotMatch(dashboard,/Importer un aperçu de cartes \(JSON\)|Cartes importées depuis un aperçu/);
 for(const label of ['Cartes visibles du jeu','Créer un code d’appairage','Désactiver et effacer','Exporter mes cartes et modules'])assert.ok(dashboard.includes(label));
 assert.match(dashboard,/el\('img',''\)/);
 assert.ok(server.includes('/api/collection/apercu'));
 assert.ok(server.includes('/api/sauvegarde'));
});

test('Unified view keeps saved cards ahead of the relay, deduplicating only canonical equivalents',()=>{
 const s=read('../src/dashboard.html');
 const fn=runInNewContext(s.slice(s.indexOf('function visibleCollectionExtras'),s.indexOf('let relayCollection'))+'\nvisibleCollectionExtras');
 const cat={'1':['base'],'2':['awakened'],'3':Object.assign([], {11:1})},saved=['1'];
 const rows=[null,{id:'3',rarete:'MR'},{id:'2',rarete:'LR-X',niveau:null},{id:'2',rarete:'LR-X'},{id:'7',rarete:'LR'}];
 assert.deepEqual(JSON.parse(JSON.stringify(fn(saved,rows,cat))),[{id:'2',rarete:'LR-X',niveau:null}]);
 assert.deepEqual(saved,['1']);
 assert.match(s,/if\(d.page==='cards'\)refreshVisibleCollectionGrid/);
 assert.doesNotMatch(s,/relayCards/);
});
