// Paired experiment harness: controlled native runner supplied by a trusted local adapter.
// No real-game actions, historical cache, or automatic promotion. Results are exploratory.
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const canon=x=>Array.isArray(x)?x.map(canon):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
const equal=(a,b)=>JSON.stringify(canon(a))===JSON.stringify(canon(b));
const clone=x=>JSON.parse(JSON.stringify(x));
const modes=['arena','campaign','tower','raid'];
const validTeam=t=>Array.isArray(t)&&t.length===3&&t.every(c=>Number.isSafeInteger(c?.id)&&c.id>0)&&new Set(t.map(c=>c.id)).size===3;
const allowed={module:['g'],collective:['lk'],passive:['instrumentation']};
function differences(a,b,path=[]){
 if(equal(a,b))return [];
 if(a&&b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)){
  return [...new Set([...Object.keys(a),...Object.keys(b)])].flatMap(k=>differences(a[k],b[k],[...path,k]));
 }
 return [path];
}
export function designExperiment({patch,roster,mode,kind,control,candidate,seeds,subject=null}={}){
 if(typeof patch!=='string'||!patch||!['owned','global'].includes(roster)||!modes.includes(mode)||!Object.hasOwn(allowed,kind))throw Error('Contexte invalide');
 if(!validTeam(control?.team)||!validTeam(candidate?.team)||!control.scenario||!equal(control.scenario,candidate.scenario))throw Error('Scénario ou trio incompatible');
 if(!Array.isArray(seeds)||seeds.length<32||seeds.length>512||seeds.some(s=>!Number.isSafeInteger(s)||s<0)||new Set(seeds).size!==seeds.length)throw Error('32 à 512 graines uniques nécessaires');
 const diffs=differences(control,candidate);
 if(!diffs.length)throw Error('Aucun changement à isoler');
 const slots=new Set();
 for(const path of diffs){
  if(kind==='passive'){
   if(path[0]!=='instrumentation')throw Error('Le test passif ne doit changer que son instrumentation');
  }else{
   if(path[0]!=='team'||!/^([012])$/.test(path[1]||'')||!allowed[kind].includes(path[2]))throw Error('Plusieurs facteurs modifiés');
   slots.add(path[1]);
  }
 }
 if(kind==='module'){
  if(slots.size!==1)throw Error('Un seul porteur de module par expérience');
  const i=Number([...slots][0]),a=control.team[i].g||[],b=candidate.team[i].g||[];
  if(!Array.isArray(a)||!Array.isArray(b)||Math.abs(a.length-b.length)>1)throw Error('Un seul module par expérience');
  const changed=Array.from({length:Math.max(a.length,b.length)},(_,j)=>j).filter(j=>!equal(a[j],b[j]));
  if(changed.length!==1)throw Error('Un seul emplacement de module par expérience');
 }
 if(kind==='collective'&&slots.size!==1)throw Error('Une sélection de collectifs par expérience');
 const design={patch,roster,mode,kind,subject,control:clone(control),candidate:clone(candidate),seeds:[...seeds]};
 return {...design,id:hash(canon(design)),status:'exploratory'};
}
export async function executeExperiment(input,{validate,simulate,maxPairs=512}={}){
 const plan=designExperiment(input);
 if(typeof validate!=='function'||typeof simulate!=='function')throw Error('Adaptateur natif obligatoire');
 if(plan.seeds.length>maxPairs)throw Error('Budget dépassé');
 if(!await validate(clone(plan.control),plan)||!await validate(clone(plan.candidate),plan))throw Error('Configuration refusée par le validateur');
 const deltas=[];let control=0,candidate=0;
 for(const seed of plan.seeds){
  const one=async config=>{const r=await simulate(clone(config),seed,plan);if(typeof r!=='number'||!Number.isFinite(r))throw Error('Résultat natif invalide');return r};
  // Alternate invocation order, but use identical seeds and initial scenario in each pair.
  let a,b;if(deltas.length%2){b=await one(plan.candidate);a=await one(plan.control)}else{a=await one(plan.control);b=await one(plan.candidate)}
  control+=a;candidate+=b;deltas.push(b-a);
 }
 const n=deltas.length,mean=deltas.reduce((a,b)=>a+b,0)/n;
 const margin=1.96*Math.sqrt(deltas.reduce((s,x)=>s+(x-mean)**2,0)/(n*(n-1)));
 return {id:plan.id,patch:plan.patch,mode:plan.mode,roster:plan.roster,kind:plan.kind,pairs:n,controlMean:control/n,candidateMean:candidate/n,
  delta:mean,approximate95:[mean-margin,mean+margin],wins:deltas.filter(x=>x>0).length,losses:deltas.filter(x=>x<0).length,
  source:'controlled-local-simulation',status:'exploratory',eligibleForLearning:false,independentValidation:false};
}
