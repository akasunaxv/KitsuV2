// Stage 1: non-cached paired Monte Carlo, with a predeclared finite stopping rule.
import {createHash,randomBytes} from 'node:crypto';
import {performance} from 'node:perf_hooks';
export const ARENA_BASELINE='c4105e8bbb69466636520f3ff889ef0fd189337f';
const BATCH=1000, TARGET=.02, ALPHA=.05, MAX_LOOKS=100;
const sha=x=>createHash('sha256').update(x).digest('hex');
const hex=(x,n)=>typeof x==='string'&&new RegExp('^[0-9a-f]{'+n+'}$').test(x);
function canonical(value){
 if(value===null||typeof value==='boolean'||typeof value==='string'||(typeof value==='number'&&Number.isFinite(value)))return value;
 if(Array.isArray(value)){
  if(Object.keys(value).length!==value.length||Array.from({length:value.length},(_,i)=>i).some(i=>!Object.hasOwn(value,i)))throw Error('Sparse or non-JSON array');
  return value.map(canonical);
 }
 if(value&&Object.getPrototypeOf(value)===Object.prototype){
  return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));
 }
 throw Error('Configuration must contain only finite JSON values');
}
const signature=value=>sha(JSON.stringify(canonical(value)));
const clone=value=>JSON.parse(JSON.stringify(value));
function validateScenario(s){
 const trio=t=>Array.isArray(t)&&t.length===3&&t.every(c=>Number.isSafeInteger(c?.id)&&c.id>0)&&new Set(t.map(c=>c.id)).size===3;
 if(!s||!trio(s.allies)||!trio(s.opponents)||typeof s.reverseOrder!=='boolean')throw Error('Two ordered trios and explicit reverseOrder required');
}
function validatePlan(plan){
 const {patch,engineHash,baselineCommit,candidateCommit,scenario,seeds,maxLooks}=plan||{};
 if(typeof patch!=='string'||!patch.trim()||!hex(engineHash,64)||baselineCommit!==ARENA_BASELINE||
    !hex(candidateCommit,40)||candidateCommit===baselineCommit||
    !Number.isInteger(maxLooks)||maxLooks<1||maxLooks>MAX_LOOKS||
    !Array.isArray(seeds)||seeds.length!==BATCH*maxLooks||
    seeds.some(s=>!Number.isInteger(s)||s<0||s>0xffffffff))throw Error('Invalid paired simulation plan');
 validateScenario(scenario);
 if(plan.configuration!==signature(scenario)||plan.seedList!==signature(seeds))throw Error('Modified configuration or seeds');
 const {id,...body}=plan;
 if(id!==signature(body))throw Error('Modified plan');
}
// Uniform independent draws with replacement. Duplicate seeds are permitted and reported.
// Save the returned plan before running any simulation; never choose a new plan based on results.
export function createArenaTrialPlan({patch,engineHash,candidateCommit,scenario,maxLooks=20}={}){
 if(!Number.isInteger(maxLooks)||maxLooks<1||maxLooks>MAX_LOOKS)throw Error('Invalid maximum looks');
 const config=canonical(scenario);
 const bytes=randomBytes(maxLooks*BATCH*4);
 const seeds=Array.from({length:maxLooks*BATCH},(_,i)=>bytes.readUInt32LE(i*4));
 const body={patch,engineHash,baselineCommit:ARENA_BASELINE,candidateCommit,scenario:config,
  seeds,maxLooks,configuration:signature(config),seedList:signature(seeds)};
 const plan={...body,id:signature(body)};
 validatePlan(plan);return plan;
}
function interval(c,n,looks){
 // Union bound: four one-sided Hoeffding bounds at each of the declared looks.
 // Unresolved trials may be wins or losses; never discard them to narrow the interval.
 const radius=Math.sqrt(Math.log(4*looks/ALPHA)/(2*n));
 return [Math.max(0,c.win/n-radius),Math.min(1,(c.win+c.unresolved)/n+radius)];
}
function summary(c,n,maxLooks){
 const bounds=interval(c,n,maxLooks);
 return {...c,attempts:n,probability:c.unresolved?null:c.win/n,
  observedWinFraction:c.win/n,unresolvedFraction:c.unresolved/n,interval95:bounds,halfWidth:(bounds[1]-bounds[0])/2};
}
function adapterMatches(adapter,plan,key){
 return adapter&&adapter.commit===plan[key+'Commit']&&adapter.patch===plan.patch&&adapter.engineHash===plan.engineHash&&
  typeof adapter.validate==='function'&&typeof adapter.simulate==='function';
}
export async function runArenaTrialPlan(input,{baseline,candidate}={}){
 validatePlan(input);
 const plan=clone(input);
 if(!adapterMatches(baseline,plan,'baseline')||!adapterMatches(candidate,plan,'candidate'))throw Error('Adapter identity does not match frozen plan');
 for(const adapter of [baseline,candidate])if(!await adapter.validate(clone(plan.scenario)))throw Error('Scenario rejected by native adapter');
 const counts=[{win:0,loss:0,unresolved:0,simulationMs:0},{win:0,loss:0,unresolved:0,simulationMs:0}];
 let n=0,precisionReached=false,base,next;
 const start=performance.now();
 const adapters=[baseline,candidate];
 for(const [index,seed] of plan.seeds.entries()){
  // Alternate invocation order to reduce systematic warm-up bias. No historical cache.
  for(const i of index%2?[1,0]:[0,1]){
   const t=performance.now();
   const result=await adapters[i].simulate(clone(plan.scenario),seed);
   counts[i].simulationMs+=performance.now()-t;
   if(!['win','loss','unresolved'].includes(result))throw Error('Invalid simulation result at seed index '+index+' for '+(i?'candidate':'baseline'));
   counts[i][result]++;
  }
  n++;
  if(n%BATCH===0){
   base=summary(counts[0],n,plan.maxLooks);next=summary(counts[1],n,plan.maxLooks);
   if(base.halfWidth<=TARGET&&next.halfWidth<=TARGET){precisionReached=true;break;}
  }
 }
 return {id:plan.id,patch:plan.patch,engineHash:plan.engineHash,baselineCommit:plan.baselineCommit,candidateCommit:plan.candidateCommit,
  configuration:plan.configuration,seedList:plan.seedList,usedSeedList:signature(plan.seeds.slice(0,n)),
  pairs:n,newSimulations:n*2,reusedSimulations:0,repeatedSeedDraws:n-new Set(plan.seeds.slice(0,n)).size,
  baseline:base,candidate:next,differenceInterval95:[Math.max(-1,next.interval95[0]-base.interval95[1]),Math.min(1,next.interval95[1]-base.interval95[0])],
  wallMs:performance.now()-start,precisionReached,looks:n/BATCH,maxLooks:plan.maxLooks,
  status:precisionReached?'local-monte-carlo-precision-reached':'local-monte-carlo-insufficient',
  method:'Simultaneous Hoeffding bounds over predeclared looks; unresolved trials bounded as unknown outcomes.',
  note:'Conditional local simulation only. Adapter identities are assertions, not authentication. Timing includes adapter overhead; shared-process RAM is not attributable. No real-match validation or release decision.'};
}
