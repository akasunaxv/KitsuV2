// Read-only model for the historical dock, using the local application's recorded results.
// This module never reads the game page, sends a request, or changes the save.
const KEY = ['cauchemarNormal','cauchemarDifficile','cauchemarExtreme','normal','difficile','extreme'];
const MODES = new Set(['owned','global']);
const newer = (a,b) => b.missed-a.missed || a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
const finite = n => Number.isFinite(n) ? n : null;
const values = v => Array.isArray(v) ? v : [];

function selectReport(report, roster, engineVersion, collectionProfile) {
 const data = report?.modulesV2;
 if (!values(data?.worlds).length || ![64,128,256].includes(data.n)) return {state:'absent'};
 const kind = report.rosterMode ?? data.manifest?.rosterMode ?? data.rosterMode ?? 'owned';
 if (kind !== roster || (data.manifest?.rosterMode && data.manifest.rosterMode !== kind)) return {state:'wrong-roster'};
 if (engineVersion && report.version !== engineVersion) return {state:'stale-engine'};
 if (roster==='owned' && (!collectionProfile || data.fingerprint!==collectionProfile)) return {state:'stale-collection'};
 return {state:'ready',data,date:report.date??null};
}
function coverage(rows) {
 const result=rows.reduce((a,w)=>({safe:a.safe+w.safe,total:a.total+w.total}),{safe:0,total:0});
 return {...result,missed:result.total-result.safe};
}
function worldSummary(w) {
 return {id:w.id,name:w.name,safe:w.safe,total:w.total,missed:w.total-w.safe};
}
function validCount(w) {
 return Number.isSafeInteger(w?.safe)&&Number.isSafeInteger(w?.total)&&w.safe>=0&&w.total>=w.safe;
}
function card(c) {
 return {name:c.name,rarity:c.rarity??null,level:finite(c.lv),modules:values(c.gear).map(g=>({name:g.name,grade:g.grade??null,level:finite(g.lv)}))};
}

export function coachDockModel({reports={},roster='owned',worldId=null,engineVersion=null,collectionProfile=null,relayConnected=false,coachReady=false,appVersion=null,collectionUpdatedAt=null,invocation=null}={}) {
 if (!MODES.has(roster)) throw new TypeError('Périmètre du Coach invalide.');
 const plan=selectReport(reports[roster],roster,engineVersion,collectionProfile);
 const common={state:plan.state,roster};
 const model={
  combat:{state:'unavailable',reason:'requires-authorized-live-source',suggestion:null},
  equipe:{...common,world:null,cards:[]},
  plan:{...common,threshold:90,attemptsPerFight:null,date:null,worlds:[],coverage:null},
  roadmap:{...common,priority:[],cauchemarExtreme:[]},
  tirage:invocation?.mesure===true&&invocation.aRefaire===false?{state:'ready',verdict:typeof invocation.verdict==='string'?invocation.verdict:null,banners:values(invocation.bannieres).map(x=>({series:x.serie??null,verdict:x.verdict??null}))}:{state:'not-measured',verdict:null,banners:[]},
  avenir:{state:'not-measured'},
  sante:{appVersion,engineVersion,collectionUpdatedAt,relayConnected:relayConnected===true,coachReady:coachReady===true},
 };
 if (plan.state!=='ready') return model;
 const worlds=plan.data.worlds.filter(w=>typeof w?.id==='string'&&typeof w.name==='string'&&validCount(w));
 if (!worlds.length) return {...model,equipe:{...model.equipe,state:'absent'},plan:{...model.plan,state:'absent'},roadmap:{...model.roadmap,state:'absent'}};
 const chosen=worldId===null?worlds[0]:worlds.find(w=>w.id===worldId);
 const attempts=plan.data.n;
 const priorities=worlds.map(worldSummary).filter(w=>w.missed>0).sort(newer);
 const extreme=worlds.flatMap(w=>values(w.details).filter(d=>d.k===2&&Number.isInteger(d.points)&&d.points>=0&&d.points<=attempts&&d.points*10<attempts*9&&!d.alternative?.rescue).map(d=>({world:w.id,stage:d.index??null,title:d.title??null,stars:d.points,attempts,difficulty:KEY[d.k]}))).sort((a,b)=>a.stars-b.stars);
 return {...model,
  equipe:chosen&&values(chosen.cards).length===3?{...common,world:chosen.id,cards:chosen.cards.map(card)}:{...model.equipe,state:'world-or-team-missing'},
  plan:{...common,date:plan.date,threshold:90,attemptsPerFight:attempts,worlds:worlds.map(worldSummary),coverage:coverage(worlds)},
  roadmap:{...common,priority:priorities,cauchemarExtreme:extreme},
 };
}
