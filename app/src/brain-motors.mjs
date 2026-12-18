// Shared producer contract for the strategic motors. This is provenance, NOT validation.
// Never infer accuracy from successful local simulations or historical cache hits.
export const MOTOR_SCHEMA=1;
export const MOTOR_MODES=['arena','campaign','tower','raid'];
const scopes=['owned','global'];
const text=x=>typeof x==='string'&&x.trim().length>0;
const count=x=>Number.isSafeInteger(x)&&x>=0?x:null;
export function motorProvenance({mode,roster,patch,engineVersion,engineFingerprint=null,evaluatorFingerprint=null,profile=null,context=null,analysisKey=null,createdAt=null,newTrials=null,reusedTrials=null}={}){
 if(!MOTOR_MODES.includes(mode)||!scopes.includes(roster)||!text(patch)||!text(engineVersion))throw Error('Contexte moteur incomplet');
 return {schema:MOTOR_SCHEMA,mode,roster,patch,engineVersion,engineFingerprint:text(engineFingerprint)?engineFingerprint:null,
  evaluatorFingerprint:text(evaluatorFingerprint)?evaluatorFingerprint:null,profile:text(profile)?profile:null,
  context:text(context)?context:null,analysisKey:text(analysisKey)?analysisKey:null,createdAt,
  newTrials:count(newTrials),reusedTrials:count(reusedTrials),source:'local-simulation',validation:'unverified',eligibleForLearning:false};
}
// A report is inspected for context, never ingested as evidence. Historical files remain untouched.
export function inspectMotor(report,{mode,roster,patch,engineVersion,profile=null,context=null,patchChange=null}={}){
 const base={mode,roster,usableForBrain:false,eligibleForLearning:false,source:'local-simulation'};
 if(!report||typeof report!=='object')return {...base,state:'missing',reason:'Aucun rapport'};
 const p=report.brainProvenance;
 const explicitRoster=report.rosterMode??report.modulesV2?.manifest?.rosterMode;
 if(explicitRoster&&explicitRoster!==roster)return {...base,state:'mismatch',reason:'Catalogue différent'};
 if(report.version&&report.version!==engineVersion)return {...base,state:'stale',reason:'Ancienne version du moteur'};
 if(!p||p.schema!==MOTOR_SCHEMA)return {...base,state:'legacy',reason:'Rapport antérieur au contrat Brain'};
 if(p.mode!==mode||p.roster!==roster||p.source!=='local-simulation')return {...base,state:'mismatch',reason:'Origine ou périmètre incompatible'};
 if(p.patch!==patch||p.engineVersion!==engineVersion)return {...base,state:'stale',reason:'Ancien patch'};
 if(patchChange?.patch===patch&&patchChange.state==='same-patch-drift'){
  const date=typeof p.createdAt==='number'?p.createdAt:Date.parse(p.createdAt);
  if(!Number.isFinite(date)||date<patchChange.observedAt)return {...base,state:'stale',reason:'Catalogue modifié sans changement de version'};
 }
 if(roster==='owned'&&(!profile||p.profile!==profile))return {...base,state:'stale',reason:'Collection ou configuration modifiée'};
 if(mode==='arena'&&roster==='owned'&&(!context||p.context!==context))return {...base,state:'stale',reason:'Contexte Arène modifié'};
 return {...base,state:'unverified',reason:'Simulation locale non validée indépendamment',
  provenance:{newTrials:count(p.newTrials),reusedTrials:count(p.reusedTrials),createdAt:p.createdAt??null,
   hasEngineFingerprint:text(p.engineFingerprint),hasEvaluatorFingerprint:text(p.evaluatorFingerprint)}};
}
export function brainMotorPlan({patch,engineVersion,roster='owned',reports={},profiles={},arenaContext=null,journal=[],patchChange=null}={}){
 if(!text(patch)||!text(engineVersion)||!scopes.includes(roster))throw Error('Contexte Brain invalide');
 const motors=MOTOR_MODES.map(mode=>inspectMotor(reports[mode],{mode,roster,patch,engineVersion,profile:profiles[mode],context:mode==='arena'?arenaContext:null,patchChange}));
 const rows=Array.isArray(journal)?journal:[];
 const ranked=rows.filter(r=>!r?.conflicting&&r?.engineVersion===patch&&r?.mode==='pvp'&&r?.observedPvp===true&&r?.resultSource==='server'&&['win','lose','draw'].includes(r.result));
 // Counts are descriptive only, not a sample-size or accuracy certification.
 return {patch,roster,motors,rankedObservations:ranked.length,gate:'pvp-validation-required',learningReady:false,
  priorities:[
   {id:'pvp',state:'blocked',label:'Vérifier les règles PvP et les prédictions sur des combats réels',reason:'Multiplicateur PV et validation indépendante non établis'},
   {id:'motor',state:'prepared',label:'Contrat commun des moteurs',reason:'Provenance et séparation des périmètres, aucun score promu'},
   {id:'mechanics',state:'prepared',label:'Passifs, collectifs et modules',reason:'Déclarations natives consultables ; effets causaux à tester'},
   {id:'modes',state:'waiting',label:'Stratégie multi-modes et bannières',reason:'Dépend de moteurs vérifiés'},
   {id:'learning',state:'blocked',label:'Apprentissage et décisions autonomes',reason:'Aucun rapport simulé admis comme preuve'}
  ],invocation:{state:'blocked',reason:'Les gains d’invocation dépendent des quatre modes ; pas de recommandation Brain certifiée'}};
}
