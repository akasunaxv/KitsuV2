import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const panel=readFileSync(new URL('../../moteur/panneau/index.html',import.meta.url),'utf8');
const parse=runInNewContext(panel.slice(panel.indexOf('function invocationProgress('),panel.indexOf('function updateInvocationProgress('))+'\ninvocationProgress',{dur:s=>s+' s'});
const base={action:'invocation',debut:1000,fin:null};
test('bannières : référence indéterminée puis compte exact et ETA après un échantillon',()=>{
 assert.match(parse(base,5000),/Préparation.*écoulé : 4 s/);
 const waiting=parse({...base,lignes:['[ 3 s] Bannières · référence · 10 cartes à comparer']},5000);
 assert.match(waiting,/Calcul de la référence/);assert.doesNotMatch(waiting,/value=|reste estimé/);
 const small=parse({...base,lignes:['Bannières · cartes 1/10 · 1500 ms · 0 reprises']},6000);
 assert.match(small,/value="1" max="10"/);assert.doesNotMatch(small,/reste estimé/);
 const live=parse({...base,lignes:['Bannières · cartes 4/10 · 12000 ms · 1 reprises']},14000);
 assert.match(live,/4 \/ 10.*reste estimé : 24 s/);
});
test('bannières : reprise de cache, interruption et analyse avancée ne donnent pas de faux ETA',()=>{
 const cache='Bannières · cartes 6/10 · 8000 ms · 6 reprises';
 assert.doesNotMatch(parse({...base,lignes:[cache]},10000),/reste estimé/);
 assert.match(parse({...base,lignes:[cache,'Bannières · analyse du catalogue']},10000),/Analyse avancée/);
 assert.match(parse({...base,fin:10000,code:0},12000),/terminée en 9 s/);
 assert.match(parse({...base,fin:10000,code:null},12000),/interrompue après 9 s/);
 assert.equal(parse({...base,action:'cauchemar3'},5000),'');
});
