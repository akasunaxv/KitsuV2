import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
test('Fiche avec plusieurs liens, priorité à la carte puis aux liens actifs',()=>{
 const html=readFileSync(new URL('../../moteur/panneau/index.html',import.meta.url),'utf8');
 const line=html.split('\n').find(x=>x.includes('const mine = r.liens.filter'));
 const liens=[[2,3],[1],[1,2],[1,3]].map((ids,i)=>({ids,garde:i===3,pct:4}));
 const sorted=runInNewContext(line+'\nmine',{id:'1',r:{liens}});
 assert.deepEqual(sorted,[liens[3],liens[2],liens[0]]);
});
