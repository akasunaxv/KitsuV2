import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = new URL('../../', import.meta.url);
const engineFiles = [
  'moteur/cauchemar3.mjs',
  'moteur/tour.mjs',
  'moteur/raid.mjs',
  'moteur/serveur.mjs',
  'moteur/arene.mjs',
  'moteur/lib/arene.mjs',
  'moteur/lib/garder.mjs',
];

test('Les moteurs locaux modifiés restent syntaxiquement valides après préparation',()=>{
  for (const file of engineFiles) {
    const path = fileURLToPath(new URL(file, root));
    assert.doesNotThrow(()=>execFileSync(process.execPath,['--check',path],{stdio:'pipe'}),file);
  }
});

test('Le JavaScript intégré au panneau local reste syntaxiquement valide',()=>{
  const html=readFileSync(new URL('moteur/panneau/index.html',root),'utf8');
  const scripts=[...html.matchAll(/<script\\b[^>]*>([\\s\\S]*?)<\\/script>/gi)].map(x=>x[1]).filter(x=>x.trim());
  assert.ok(scripts.length>0,'script du panneau absent');
  for(const [i,source] of scripts.entries())assert.doesNotThrow(()=>new vm.Script(source,{filename:'panneau-inline-'+i+'.js'}));
});
