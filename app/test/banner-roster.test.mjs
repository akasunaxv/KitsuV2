import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {bannerRoster} from '../../moteur/lib/banner-roster.mjs';
import {planInvocation} from '../../moteur/lib/plan.mjs';
const m=(id,n,other={})=>({id,n,r:'M',...other});
const mr=(id,n,other)=>m(id,n,{appearanceRarity:'MR',...other});
const cards=[mr(9840301,'Minato Prime'),m(9840302,'Kakashi'),m(9840303,'Obito'),
  mr(9811401,'Madara'),mr(9800124,'Kanki'),mr(59800124,'Kanki',{mrx:true,lrxBase:9800124})];
const G={CHAR_BY_ID:Object.fromEntries(cards.map(c=>[c.id,c])),memoryFeatured:()=>cards[3]};
test('Éclair jaune : Minato, Kakashi, Obito par ID, aucun emprunt aux Souvenirs',()=>{
 const b={mr:true,presentation:{featuredCards:[9840302,9840301,9840303]},poolIds:{M:[9840302,9840303,9840302]}};
 assert.deepEqual(bannerRoster(G,b,0,{quick:true}),{mr:[9840301],lr:[9840302,9840303],ur:[],available:true});
 assert.equal(bannerRoster(G,{...b,presentation:{}},0,{quick:true}).available,false);
 assert.equal(bannerRoster(G,{...b,poolIds:{M:[99]}},0,{quick:true}).available,false);
});
test('Souvenirs : vedette native uniquement, jamais la forme éveillée de même nom',()=>{
 const b={poolIds:{M:[]}},g={...G,MEMORY_BANNERS:[b],memoryFeatured:()=>cards[4]};
 assert.deepEqual(bannerRoster(g,b,0,{quick:true,memory:true}).mr,[9800124]);
 assert.equal(bannerRoster({...g,memoryFeatured:()=>cards[5]},b,0,{quick:true,memory:true}).available,false);
});
test('Sauvegarde : une tuile MR affichée avec possession sur le bon ID ; éditions et LR-X restent distinctes',()=>{
 const panel=readFileSync(new URL('../../moteur/panneau/index.html',import.meta.url),'utf8');
 const fn=panel.slice(panel.indexOf('function colRender()'),panel.indexOf('// ---------- 5.69 : cartes a garder'));
 const row=(name,r,parent=null)=>[name,r,'portrait','Série',0,0,0,0,0,0,r,parent];
 const result={},scope={CARTES:{1:row('Kanki','MR'),2:row('Kanki','MR',1),3:row('Kanki','MR'),4:row('Kanki','LR'),5:row('Kanki','LR-X')},
 COL:{j:{owned:{2:1},lv:{2:99},stars:{2:3}}},COL_RARITY:'all',COL_Q:'',pageAct:()=> 'sauvegarde',
 sansAcc:s=>s,esc:s=>s,pf:id=>'portrait-'+id+';',setH:(k,v)=>{result[k]=v;},$:()=>({})};
 runInNewContext(fn+'\ncolRender()',scope);
 assert.match(result.colStats,/4 cartes au total · 2 MR · 1 LR-X · 1 LR · 1 possédées/);
 assert.match(result.coll,/portrait-1;.*?Possédée · Niv. 99 · 3★ · MR-X éveillée/);
 assert.doesNotMatch(result.coll,/portrait-2;/);
});
test('un rapport 6.13.18 doit être recalculé avant de montrer une carte',()=>{
 const r=planInvocation({S:{},conseils:{invocation:{searchRevision:2,bannieres:[{serie:'Eclair jaune',cartes:[{id:9811401,carte:'Madara'}]}]}}});
 assert.equal(r.aRefaire,true);assert.deepEqual(r.bannieres,[]);
});
