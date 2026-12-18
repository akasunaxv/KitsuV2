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

// Factorial interaction: measures whether two isolated changes add up, rather than
// calling any two strong cards synergistic. Only changes on distinct team members
// are supported in this first diagnostic implementation.
export function designInteraction({patch,roster,mode,control,a,b,combined,kindA,kindB,seeds,subject=null}={}){
 if(!['module','collective'].includes(kindA)||!['module','collective'].includes(kindB))throw Error('Interaction non instrumentée');
 const x=designExperiment({patch,roster,mode,kind:kindA,control,candidate:a,seeds,subject});
 const y=designExperiment({patch,roster,mode,kind:kindB,control,candidate:b,seeds,subject});
 const slots=c=>control.team.map((u,i)=>!equal(u,c.team[i])?i:-1).filter(i=>i>=0);
 const sa=slots(a),sb=slots(b);
 if(sa.length!==1||sb.length!==1||sa[0]===sb[0])throw Error('Facteurs non indépendants');
 const expected=clone(control);expected.team[sa[0]]=clone(a.team[sa[0]]);expected.team[sb[0]]=clone(b.team[sb[0]]);
 if(!equal(expected,combined))throw Error('La combinaison contient des changements supplémentaires');
 const plan={patch,roster,mode,subject,control:clone(control),a:clone(a),b:clone(b),combined:expected,seeds:[...seeds],kindA,kindB,factors:[x.id,y.id]};
 return {...plan,id:hash(canon(plan)),status:'exploratory'};
}
export async function executeInteraction(input,{validate,simulate,maxPairs=256}={}){
 const plan=designInteraction(input);
 if(typeof validate!=='function'||typeof simulate!=='function')throw Error('Adaptateur natif obligatoire');
 if(plan.seeds.length>maxPairs)throw Error('Budget dépassé');
 const configs=[plan.control,plan.a,plan.b,plan.combined];
 for(const config of configs)if(!await validate(clone(config),plan))throw Error('Configuration refusée par le validateur');
 const sums=[0,0,0,0],effects=[];
 for(const seed of plan.seeds){
  const values=[];
  for(let i=0;i<4;i++){const j=(i+effects.length)%4,r=await simulate(clone(configs[j]),seed,plan);if(typeof r!=='number'||!Number.isFinite(r))throw Error('Résultat natif invalide');values[j]=r;sums[j]+=r;}
  effects.push(values[3]-values[1]-values[2]+values[0]);
 }
 const n=effects.length,mean=effects.reduce((a,b)=>a+b,0)/n;
 const margin=1.96*Math.sqrt(effects.reduce((s,x)=>s+(x-mean)**2,0)/(n*(n-1)));
 return {id:plan.id,patch:plan.patch,mode:plan.mode,roster:plan.roster,pairs:n,simulations:n*4,means:sums.map(v=>v/n),
  interaction:mean,approximate95:[mean-margin,mean+margin],source:'controlled-local-simulation',status:'exploratory',
  eligibleForLearning:false,independentValidation:false};
}
