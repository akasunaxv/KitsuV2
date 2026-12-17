import test from 'node:test';
import assert from 'node:assert/strict';
import {indexMechanics,mechanicTags,planMechanics} from '../src/brain-mechanics.mjs';
import {designExperiment,executeExperiment} from '../src/brain-experiments.mjs';
const graph={version:'p',rosterMode:'owned',cards:[{id:1,name:'A',rarity:'LR',abilities:[{key:'a',name:'A',description:'Régénération et bouclier'}],collectives:[{key:'c'}],modules:[{id:'m'}]}],nodes:[{kind:'collective',key:'c',name:'Lien',stat:'hp',pct:10,cardIds:[1,2]}]};
const G={GEAR:[{id:'m',name:'M',on:true,desc:['Soin','Vitesse','Énergie'],pdesc:['','Bouclier','Dégâts']},{id:'off',on:false}],gearLvMax:r=>r*10};
test('Mechanics indexes native grade-specific descriptions, not invented effects',()=>{
 const x=indexMechanics({graph,G,patch:'p'});
 assert.deepEqual(mechanicTags('Régénération et bouclier'),['healing','shield']);
 assert.equal(x.modules.length,3);assert.equal(x.modules[1].levelCap,20);
 assert.equal(x.modules[1].passive,'Bouclier');assert.equal(x.cards[0].abilities[0].verified,false);
 assert.equal(x.collectives[0].verified,false);
 assert.throws(()=>indexMechanics({graph,G,patch:'other'}),/incompatible/);
});
test('Mechanics plan is bounded, deterministic and refuses autonomous execution',()=>{
 const x=indexMechanics({graph,G,patch:'p'}),a=planMechanics(x,{focus:1,limit:3});
 assert.deepEqual(a.tasks.map(t=>t.kind),['passive','collective','module']);
 assert.equal(a.canAutoExecute,false);assert.equal(a.total,5);
 assert.deepEqual(a,planMechanics(x,{focus:1,limit:3}));
});
const make=()=>{const control={team:[{id:1,lv:99,g:[{id:'m',r:1,lv:1}],lk:[]},{id:2,g:[]},{id:3,g:[]}],scenario:{enemy:[4,5,6]}};
 const candidate=structuredClone(control);candidate.team[0].g[0].lv=2;
 return {patch:'p',roster:'owned',mode:'arena',kind:'module',control,candidate,seeds:Array.from({length:32},(_,i)=>i+100)};};
test('Paired experiments reject confounding, duplicate seeds, and two changed module slots',()=>{
 const x=make();assert.ok(designExperiment(x).id);
 x.candidate.team[0].lv=100;assert.throws(()=>designExperiment(x),/facteurs/);
 const y=make();y.candidate.team[0].g.push({id:'m2'});assert.throws(()=>designExperiment(y),/emplacement/);
 const z=make();z.seeds[1]=z.seeds[0];assert.throws(()=>designExperiment(z),/graines/);
});
test('Paired runner uses identical seeds, legal configs and never promotes exploratory gains',async()=>{
 const x=make(),calls=[];
 const r=await executeExperiment(x,{validate:()=>true,simulate:(c,s)=>{calls.push(s);return (s%2)+c.team[0].g[0].lv}});
 assert.equal(r.pairs,32);assert.equal(r.delta,1);assert.deepEqual(r.approximate95,[1,1]);
 assert.equal(r.eligibleForLearning,false);assert.equal(r.independentValidation,false);
 assert.ok(calls.every((v,i)=>i%2===0||v===calls[i-1]));
 await assert.rejects(executeExperiment(x,{validate:()=>false,simulate:()=>{throw Error('must not run')}}),/refusée/);
 await assert.rejects(executeExperiment(x,{validate:()=>true,simulate:()=>0,maxPairs:31}),/Budget/);
});

test('Factorial experiment distinguishes independent improvements from interaction',async()=>{
 const {designInteraction,executeInteraction}=await import('../src/brain-experiments.mjs');
 const x=make(),control=x.control,a=x.candidate,b=structuredClone(control);
 b.team[1].g.push({id:'m2',r:1,lv:1});
 const combined=structuredClone(a);combined.team[1]=structuredClone(b.team[1]);
 const spec={patch:x.patch,roster:x.roster,mode:x.mode,control,a,b,combined,kindA:'module',kindB:'module',seeds:x.seeds};
 assert.ok(designInteraction(spec).id);
 const r=await executeInteraction(spec,{validate:()=>true,simulate:(c,s)=>{
  const A=c.team[0].g[0].lv-1,B=Number(c.team[1].g.length>0);
  return s%2+A+B+2*A*B;
 }});
 assert.equal(r.simulations,128);assert.equal(r.interaction,2);
 assert.equal(r.eligibleForLearning,false);
 const broken=structuredClone(spec);broken.combined.team[2].lv=100;
 assert.throws(()=>designInteraction(broken),/supplémentaires/);
 await assert.rejects(executeInteraction(spec,{validate:c=>!c.team[1].g.length,simulate:()=>0}),/refusée/);
});

test('Native passive references are resolved and unknown references stay undescribed',async()=>{
 const {buildKnowledgeGraph}=await import('../src/brain.mjs');
 const G={CHAR_BY_ID:{1:{n:'A',appearanceRarity:'LR',passiveIds:['p','missing']}},PASSIVES:{p:{name:'Protection',pdesc:'Bouclier'}}};
 const graph=buildKnowledgeGraph({G,rosterMode:'global',version:'p'});
 assert.ok(graph.cards[0].abilities.some(a=>a.name==='Protection'&&a.description==='Bouclier'));
 assert.ok(graph.cards[0].abilities.some(a=>a.name==='missing'&&!a.description));
});
