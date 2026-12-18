import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const app=readFileSync(new URL('../ui/app.js',import.meta.url),'utf8');
const search=readFileSync(new URL('../src/search.mjs',import.meta.url),'utf8');
const worker=readFileSync(new URL('../ui/worker.js',import.meta.url),'utf8');

test('Le Sanctuaire affiche les modules possédés et leurs coûts de mise à niveau',()=>{
 assert.ok(app.includes('function moduleInventory()'));
 assert.ok(app.includes('Mes modules possédés'));
 assert.ok(app.includes('Prochain niveau'));
 assert.ok(app.includes('Catalogue complet des modules'));
 assert.doesNotMatch(app,/advisorContexts|Conseiller du Sanctuaire|Analyser tout mon inventaire|function workshop/);
});

test('Le conseiller automatique et son moteur de simulations sont retirés',()=>{
 assert.ok(!search.includes('adviseGlobal'));
 assert.ok(!search.includes('export function* sanctuary'));
 assert.ok(!worker.includes('sanctuary'));
 assert.ok(!worker.includes('data.start.advice'));
});


test('Une entrée absente du catalogue ne devient jamais un faux module au niveau maximum',()=>{
 assert.ok(app.includes('const findDef=m=>catalog.find(x=>String(x.id)===String(m.id)&&Number(x.r)===Number(m.r))'));
 assert.ok(app.includes('Entrée non reconnue'));
 assert.ok(app.includes('Non répertorié'));
 assert.ok(app.includes('exemplaires reconnus'));
});
