import test from 'node:test';
import assert from 'node:assert/strict';
import {paired} from '../src/paired.mjs';

test('Comparaisons appariées : gain robuste, gain fragile et tirages incompatibles',()=>{
 assert.equal(paired([1,0],[0,1]).positive,false);
 assert.equal(paired([0,1],[1,1]).better,1);
 assert.throws(()=>paired([1],[]),/Essais incomparables/);
});
