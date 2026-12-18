import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {browseBannerPools,keepBannerReports,quickBannerBudget,quickPanel} from '../../moteur/lib/banner-quick.mjs';
import {cartesAGarder} from '../../moteur/lib/garder.mjs';
import {collectionSignature,planInvocation} from '../../moteur/lib/plan.mjs';
import {optimizationProfile} from '../src/campaign.mjs';
const main={searchRevision:4,version:'patch',profile:'a',collection:'b',palier:2};
const quick={invocation:{...main,scope:'active-banners',date:'2026-12-18T13:00:00Z'}};
test('bannières ouvertes : seuls les candidats LR et MR entrent dans le calcul rapide',()=>{
 assert.deepEqual(browseBannerPools({lr:[1],ur:[2],mr:[3]},true),[[[1],'LR'],[[3],'MR']]);
 assert.equal(quickBannerBudget.base,96);
 assert.equal(quickBannerBudget.perCard,24);
 assert.equal(quickPanel(Array.from({length:120},(_,i)=>i),quickBannerBudget.fights).length,24);
 const source=readFileSync(new URL('../../moteur/conseils.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n');
 assert.match(source,/if\(quick\)\{[\s\S]*ecrire\('conseils-invocation-rapide.json'[\s\S]*\} else \{\n  \/\/ Ticket LR/);
});
test('le résultat rapide n’écrase jamais le catalogue, et un mauvais profil est refusé',()=>{
 const full={collectifs:[1],invocation:{...main,date:'2026-12-18T12:00:00Z',catalogue:{cartes:[1,2,3]}}};
 const selected=keepBannerReports(full,quick,main);
 assert.deepEqual(selected.collectifs,[1]);
 assert.equal(selected.invocation.scope,'active-banners');
 assert.ok(full.invocation.catalogue);
 assert.equal(keepBannerReports(full,quick,{...main,version:'new'}),full);
 const newer={...full,invocation:{...full.invocation,date:'2026-12-18T14:00:00Z'}};
 assert.equal(keepBannerReports(newer,quick,main),newer);
});
test('aperçu bannières sans inventaire : indicatif, aucune recommandation de dépense',()=>{
 const S={owned:{1:1},lv:{1:{l:99}},rb:{n:2}};
 const inv={...quick.invocation,inventoryKnown:false,nativePaired:true,profile:optimizationProfile(S),collection:collectionSignature(S),reference:{source:'kitsuv2-auto'},searchRevision:4,searchMode:'quick',bannieres:[]};
 const out=planInvocation({S,conseils:{invocation:inv},engineVersion:'patch'});
 assert.equal(out.aRefaire,false);
 assert.equal(out.scope,'active-banners');
 assert.equal(out.inventoryKnown,false);
 assert.equal(out.gemmes.verdict,'garder');
});
test('Transcendance : liste provisoire disponible sans simuler une campagne',()=>{
 const a={provisional:true,owned:[1,2,3,4,5,6,7,8,9],office:id=>id===9,lrx:id=>id<8,classeDe:id=>id<8?'LR':id===8?'UR':'MR',progress:id=>({stars:id===1?7:2}),force:id=>id};
 const r=cartesAGarder(a);
 assert.equal(r.provisional,true);
 assert.equal(r.cartes.filter(x=>!x.bonus).length,5);
 assert.equal(r.cartes[0].id,1);
 assert.equal(r.bonus,8);
 assert.deepEqual(r.office.map(x=>x.id),[9]);
 assert.equal(r.campagne.combats,0);
 const noLR=cartesAGarder({...a,owned:[8,9]});
 assert.equal(noLR.bonus,8);
 assert.deepEqual(noLR.office.map(x=>x.id),[9]);
});

test('les deux vues accessibles affichent des cartes lisibles sans dérouler les diagnostics', async()=>{
 const {runInNewContext}=await import('node:vm');
 const panel=readFileSync(new URL('../../moteur/panneau/index.html',import.meta.url),'utf8');
 const esc=x=>String(x??''), pf=id=>'[Portrait '+id+']';
 let rendered='';
 const capture=(_,html)=>{rendered=html;};
 const plan=panel.slice(panel.indexOf('const nbFr ='),panel.indexOf('// ---------- 5.68 : albums'));
 runInNewContext(plan+'\nplanRender();',{
  esc,pf,setH:capture,catalogueInvocation:false,
  PX:{j:{selection:{ready:true,poolKnown:true,catalogueReady:false,banners:[{id:1,carte:'Kanki',family:'PvP',score:6,possedee:false,banners:['Souvenirs Kingdom'],evidence:[{mode:'Arène simulée',gain:6,unit:'pts'}]}]},invocation:{mesure:true,scope:'active-banners',aRefaire:false,bannieres:[{serie:'Kingdom',cartes:[{id:2,carte:'Riboku',rarete:'LR',gain:0}]}]}}}
 });
 assert.doesNotMatch(rendered,/Priorité XP|Centre stratégique|Objectif stratégique|Conseils complémentaires/);
 assert.match(rendered,/<h2>Priorité d’invocation/);
 assert.match(rendered,/id="invocationProgress"/);
 assert.match(rendered,/Cartes utiles en bannière ouverte/);
 assert.match(rendered,/Kanki.*PvP.*Non possédée.*Kingdom.*Arène simulée/);assert.doesNotMatch(rendered,/Riboku/);
 assert.match(rendered,/Analyse avancée/);
 assert.doesNotMatch(rendered,/Catalogue MR \/ LR-X \/ LR —/);
 const cards=panel.slice(panel.indexOf('function gdRender()'),panel.indexOf('// ---------- fiche de carte (clic'));
 runInNewContext(cards+'\ngdRender();',{
  esc,pf,setH:capture,GD:{j:{provisional:true,palier:2,palierReel:2,places:5,office:[{id:8}],cartes:[{id:1,nom:'Kanki',stars:7},{id:2,nom:'Riboku',bonus:true}],campagne:{}}}
 });
 assert.match(rendered,/Liste provisoire/);assert.match(rendered,/Kanki.*Bonus UR \/ SSR.*Riboku/);assert.doesNotMatch(rendered,/Combats sûrs/);
});
