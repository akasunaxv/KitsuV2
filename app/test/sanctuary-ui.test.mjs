import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const app=readFileSync(new URL('../ui/app.js',import.meta.url),'utf8');

test('Le Sanctuaire analyse automatiquement l’inventaire sans formulaire de trio',()=>{
 assert.ok(app.includes('function advisorContexts()'));
 assert.ok(app.includes('Analyser tout mon inventaire'));
 assert.doesNotMatch(app,/triple67|id="objective"|id="rateS"|id="secondMode"/);
 assert.ok(app.includes('Catalogue complet des modules'));
});
