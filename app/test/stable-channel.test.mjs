import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
for(const [source,asset] of [['coach.user.js','coach-classique.user.js'],['kitsu_v2.user.js','kitsu_v2.user.js']]){
 test(source+' suit le canal stable pour les deux URL Tampermonkey',()=>{
  const body=readFileSync(new URL('../../'+source,import.meta.url),'utf8');
  for(const field of ['updateURL','downloadURL']){
   const urls=body.split(/\r?\n/).filter(line=>line.startsWith('// @'+field)).map(line=>line.trim().split(/\s+/).at(-1));
   assert.deepEqual(urls,['https://github.com/akasunaxv/KitsuV2/releases/latest/download/'+asset]);
  }
 });
}
