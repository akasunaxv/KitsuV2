import test from 'node:test';
import assert from 'node:assert/strict';
import {cartesAGarder} from '../../moteur/lib/garder.mjs';

test('La Transcendance recommande cinq LR éligibles et une UR/SSR bonus',()=>{
 const ids=[1,2,3,4,5,6,7,8,9,10];
 const trios=[[1,2,8],[3,4,8],[5,6,9],[1,3,7],[2,4,10],[5,6,7]];
 const E={
  seuil:90,
  trios,
  combats:trios.map((_,i)=>['f'+i,0,-1,0,0,0,0,null,'f'+i,[[i,100]],null,0]),
  resume:[{difficulte:'Cauchemar'}],
 };
 const r=cartesAGarder({
  c3:{etages:E},
  tw:{trios:[{ids:[1,3,7],etageMoyen:120},{ids:[5,6,9],etageMoyen:100}]},
  owned:ids,
  modes:[{mode:'raid',ids:[1,12,13]}],
  office:id=>id===10,
  classeDe:id=>id<=7?'LR':id===8?'UR':'SSR',
  lrx:id=>id<=7,
  force:id=>id,
  nom:id=>'Carte '+id,
  places:5,
 });
 assert.equal(r.cartes.filter(c=>!c.bonus).length,5);
 assert.equal(r.cartes.filter(c=>c.bonus).length,1);
 assert.ok(r.cartes.filter(c=>!c.bonus).every(c=>c.classe==='LR'&&c.devientLRX));
 assert.equal(r.bonus,8);
 assert.equal(r.cartes.at(-1).id,8);
 assert.deepEqual(r.office.map(c=>c.id),[10]);
 assert.ok(r.campagne.gardes>0);assert.ok(r.modesAnalyses.includes('raid'));assert.ok(r.cartes.find(c=>c.id===1).globalPresence>=3);
});

test('Les LR à 7 étoiles sont prioritaires en absence de gain mesuré et la meilleure copie est conservée',()=>{
 const ids=[1,2,3,4,5,6,7,8];
 const stars={1:1,2:7,3:5,4:7,5:3,6:6,7:2,8:7};
 const E={seuil:90,trios:[[1,3,8]],combats:[['sans-combat-sur',0,-1,0,0,0,0,null,'vide',[],null,0]],resume:[]};
 const r=cartesAGarder({
  c3:{etages:E},
  owned:ids,
  office:()=>false,
  classeDe:id=>id<=7?'LR':'UR',
  lrx:id=>id<=7,
  base:id=>id<=2?100:id,
  progress:id=>({stars:stars[id],level:99,awakened:false,modules:0,moduleLevels:0}),
  force:()=>0,
  nom:id=>'Carte '+id,
  places:5,
 });
 const selected=r.cartes.filter(c=>!c.bonus);
 assert.deepEqual(selected.map(c=>c.id),[2,4,6,3,5]);
 assert.equal(selected[0].stars,7);
 assert.equal(selected[1].stars,7);
 assert.ok(selected.every(c=>c.raison.includes('★')));
 assert.equal(r.bonus,8);
});
