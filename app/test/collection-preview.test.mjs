import test from 'node:test';
import assert from 'node:assert/strict';
import {previewCollection} from '../../moteur/lib/collection-preview.mjs';
import {classeRarete} from '../../moteur/lib/puissance.mjs';
test('un aperçu partiel garde les valeurs précédentes et écarte les IDs invalides',()=>{
 const catalog={2:{r:'M',appearanceRarity:'MR',n:'Catalogue'},3:{r:'M',n:'LR'},5:{r:'M',appearanceRarity:'LR-X',n:'LR-X'},6:{r:'M',prototype:true,n:'Prototype'}};
 const old=[{id:'2',niveau:99,etoiles:5},{id:'4',niveau:12,etoiles:4}];
 const draft={format:'inventaire_partiel_non_restauration',cartes:[{id:'2',rarete:'MR',nom:'Autre nom',niveau:null},{id:'3',rarete:'LR',niveau:'25'},{id:'5',rarete:'LR-X',etoiles:0},{id:'6',rarete:'LR'},{id:'5',rarete:'LR-X'},{id:'7',rarete:'LR'},{id:'3',rarete:'MR'}]};
 const res=previewCollection(draft,catalog,classeRarete,old);
 assert.equal(res.importees,3);assert.equal(res.ignorees,4);
 assert.deepEqual(res.cartes[0],{id:'2',nom:'Catalogue',rarete:'MR',niveau:99,etoiles:5});
 assert.equal(res.cartes[1].id,'4');assert.equal(res.cartes[2].etoiles,null);assert.equal(res.cartes[3].etoiles,0);
 assert.throws(()=>previewCollection({cartes:[]},catalog,classeRarete,old));
});
