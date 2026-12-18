import test from 'node:test';
import assert from 'node:assert/strict';
import {legalIndex} from '../../moteur/lib/legal-index.mjs';
import {sampleRanks} from '../src/race.mjs';
import {legalTeams} from '../src/sweep.mjs';

test('Campagne : mêmes rangs légaux et mêmes présélections que le tableau dense',()=>{
 for(const n of [0,1,2,3,7,23,48]){
  const ids=Array.from({length:n},(_,i)=>10+i);
  for(const legal of [()=>false,()=>true,(a,b,c)=>a%3!==b%3&&b%4!==c%4&&(a+b+c)%5!==0]){
   const index=legalIndex(n,legal);
   const expected=[...legalTeams(ids,legal)];
   assert.equal(index.size,expected.length);
   for(let i=0;i<index.size;i++)assert.deepEqual(index.at(i).map(x=>ids[x]),expected[i]);
   for(let i=index.size-1;i>=0;i--)assert.deepEqual(index.at(i).map(x=>ids[x]),expected[i]);
   assert.throws(()=>index.at(index.size),RangeError);
   const tri=Uint16Array.from(expected.flat().map(id=>id-10));
   for(const limit of [4,39,768,6144]){
    if(index.size<=limit)continue;
    const args={ids,limit,power:id=>id%7,series:id=>id%3,priority:[expected.at(-1)]};
    const ranks=sampleRanks({...args,index});
    assert.deepEqual([...ranks],[...sampleRanks({...args,tri})]);
    assert.equal(ranks.length,limit);
    assert.ok(ranks.includes(index.size-1));
   }
  }
 }
});
test('Campagne : un index par paire suffit pour 320 cartes',()=>{
 const x=legalIndex(320,()=>true);
 assert.equal(x.size,5410240);
 assert.ok(x.bytes<410000);
 assert.deepEqual(x.at(x.size-1),[317,318,319]);
});
