import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { comparer, resumer } from '../../moteur/lib/resume.mjs';
function snap(version, { updated = false, reorder = false, size = 2, links = true, opaque = false } = {}) {
 const CHAR_BY_ID = {}, KITS = {};
 for (let id=1; id<=size; id++) {
   CHAR_BY_ID[id] = { id, n: 'Carte '+id, atk: updated ? 11 : 10, hpK:1.12345, series:{name:'Manga'}, passive:'test' };
   const ultimate = { mult:updated?1.7:2.6, dodgeable:updated, cooldown:updated?3:2, effects:[{kind:'peur',turns:updated?2:1}, {kind:'sceau'}], secret:'private test', label:'Puissance', callback:()=>1 };
   if (opaque) Object.defineProperty(ultimate,'dodgeable',{enumerable:true,get(){throw Error('must never read')}});
   KITS[id] = { u: reorder ? Object.fromEntries(Object.entries(ultimate).reverse()) : ultimate };
 }
 return resumer({ CHAR_BY_ID, PASSIVES:{ test:{ desc: updated?'Survit à 1 PV':'Effet de dernière chance' } }, ALL_WORLDS:[], ...(links ? { LINKS:[{id:'one',name:'Roi borgne',ids:updated?[1]:reorder?[2,1]:[1,2],pct:updated?20:15,stat:updated?'VIT':'CRIT',i:reorder?40:1}] } : {}) }, { KITS }, version);
}
test('capacités, booléens, tableaux, dégâts, passifs et collectifs exposés', () => {
 const diff=comparer(snap('ancien'),snap('actuel',{updated:true}));
 assert.equal(diff.couverture.cartesComparees,2);
 assert.equal(diff.couverture.capacitesComparees,2);
 assert.equal(diff.cartesModifiees.length,2);
 assert.deepEqual(diff.cartesModifiees[0].changements.find(x=>x.quoi.endsWith('dodgeable')), { quoi:'Capacité · u.dodgeable',avant:false,apres:true });
 assert.match(JSON.stringify(diff), /u\.effects\.0\.turns/);
 assert.match(JSON.stringify(diff), /u\.cooldown/);
 assert.match(JSON.stringify(diff), /u\.mult/);
 assert.match(JSON.stringify(diff), /Survit à 1 PV/);
 assert.match(JSON.stringify(diff), /Ancien|Non membre/);
 assert.doesNotMatch(JSON.stringify(diff), /private test|callback/);
});
test('l’ordre des clés/IDs et l’index de collectif ne sont pas des changements', () => {
 assert.equal(comparer(snap('a'),snap('b',{reorder:true})).cartesModifiees.length,0);
});
test('getter opaque et collectif absent : aucune fausse suppression', () => {
 const diff=comparer(snap('a'),snap('b',{opaque:true,links:false}));
 assert.equal(diff.cartesModifiees.length,0);
 assert.equal(diff.couverture.collectifs,false);
 assert.equal(diff.couverture.capacitesPartielles,2);
});
test('un ancien relevé numérique ne confirme pas de nouveaux effets', () => {
 const baseline=snap('a'); delete baseline.schema;
 const diff=comparer(baseline,snap('b',{updated:true}));
 assert.equal(diff.couverture.descriptif,false);
 assert.doesNotMatch(JSON.stringify(diff), /dodgeable|Survit|Non membre/);
 assert.match(JSON.stringify(diff), /Ultime.*\(mult\)/);
});
test('8000 cartes comparées sans limite de catalogue et rendu paginé, recherche par ID', () => {
 const diff=comparer(snap('a',{size:8000}),snap('b',{size:8000,updated:true}));
 assert.equal(diff.couverture.cartesComparees,8000);
 assert.equal(diff.cartesModifiees.length,8000);
 const html=readFileSync(new URL('../../moteur/panneau/index.html',import.meta.url),'utf8');
 const js=html.slice(html.indexOf('function resumePatch(p)'),html.indexOf('async function chargerPatchs('));
 const host={querySelectorAll:()=>[]}, fields={pk:host,pkSearch:{value:''}};
 const ctx={$:id=>fields[id],esc:String,quand:()=>0,diff};
 runInNewContext(js+'\nPATCHES=[diff]; renderPatchs();',ctx);
 assert.equal((host.innerHTML.match(/<li>/g)||[]).length,50);
 assert.match(host.innerHTML,/data-patch-page="1"/);
 fields.pkSearch.value='8000';
 runInNewContext('renderPatchs()',ctx);
 assert.match(host.innerHTML,/Carte 8000/);
 assert.doesNotMatch(host.innerHTML,/Carte 7999/);
});

test('catalogue incomplet : ne transforme pas une lecture ratée en retraits', () => {
 assert.throws(() => resumer({ CHAR_BY_ID: {}, ALL_WORLDS: [] }, {}, 'a'), /incomplet/);
});
