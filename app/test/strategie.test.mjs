import test from 'node:test';
import assert from 'node:assert/strict';
import {goalOf,objectiveScore,normalizeObservation,mergeObservations,observedModel,observedPrior,underratedCards,moduleDelta,investmentPreview,goalBanner} from '../../moteur/lib/strategie.mjs';

test('Objectifs par mode : aucune note inventée pour un mode non mesuré',()=>{
  const gains={gainPve:12,gainPvp:4,gainTour:40,gainRaid:6};
  assert.equal(objectiveScore(gains,'pvp'),4);
  assert.equal(objectiveScore(gains,'tower'),10);
  assert.equal(objectiveScore(gains,'pve'),10.33);
  assert.equal(objectiveScore({gainPve:12},'balanced'),null);
  assert.equal(goalOf('unknown'),'balanced');
  const b={cartes:[{id:1,gainPve:20,gainPvp:2},{id:2,gainPve:3,gainPvp:18}]};
  assert.equal(goalBanner(b,'campaign').meilleure.id,1);
  assert.equal(goalBanner(b,'pvp').meilleure.id,2);
});
test('Observations : provenance, trios, déduplication et version de moteur',()=>{
  const sample={t:100,f:'fight',ver:'dom-test.js',source:'observed-game',mode:'campaign',team:[1,2,3],result:'win',preds:[.4]};
  assert.equal(normalizeObservation({...sample,source:'simulation'}),null);
  assert.equal(normalizeObservation({...sample,team:[1,1,3]}),null);
  assert.equal(normalizeObservation({...sample,preds:[1.2]}),null);
  assert.equal(normalizeObservation({...sample,mode:'arena'}).mode,'arena');
  assert.equal(normalizeObservation({...sample,mode:'unknown'}),null);
  assert.equal(normalizeObservation({...sample,mode:'raid',preds:[]}).prediction,null);
  const rows=mergeObservations([],Array.from({length:10},(_,i)=>({...sample,t:100+i})));
  assert.equal(mergeObservations(rows,[sample]).length,10);
  assert.equal(observedModel(rows,'other').n,0);
  assert.equal(observedModel(rows.slice(0,9),sample.ver).signals.length,0);
  const model=observedModel(rows,sample.ver);
  assert.equal(model.n,10);assert.equal(model.wins,10);
  assert.ok(observedPrior(model,[{id:1},{id:2},{id:3}])>0);
  assert.equal(observedPrior(model,[{id:4},{id:5},{id:6}]),0);
});
test('Découverte : uniquement un gain mesuré avec podium global actuel',()=>{
  const catalogue={cartes:[{id:1,carte:'A',mesuree:true,gainPve:8,globalFresh:{gainPve:true},globalRanks:{gainPve:null}},{id:2,carte:'B',mesuree:true,gainPve:20},{id:3,carte:'C',mesuree:true,gainPve:30,globalFresh:{gainPve:true},globalRanks:{gainPve:1}}]};
  assert.deepEqual(underratedCards(catalogue).map(c=>c.id),[1]);
});
test('Comparateur : étages et points de victoire ne sont pas confondus',()=>{
  assert.equal(moduleDelta('tower',100,115),15);
  assert.equal(moduleDelta('pvp',.5,.58),8);
  assert.equal(moduleDelta('pve',null,.5),null);
});
test('Investissement : coût inconnu ou budget insuffisant sans valeur fictive',()=>{
  const x=investmentPreview({gains:{gainPvp:8},goal:'pvp',cost:500,available:300,conditional:true});
  assert.equal(x.score,8);assert.equal(x.affordable,false);assert.equal(x.remaining,-200);assert.equal(x.per1000,16);
  const y=investmentPreview({gains:{gainPvp:8},goal:'pvp',cost:null,available:300});
  assert.equal(y.cost,null);assert.equal(y.affordable,null);assert.equal(y.per1000,null);
});
