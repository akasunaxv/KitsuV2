// Pure orchestration for the future local Brain service. No network, UI or game actions.
import {buildKnowledgeGraph} from './brain.mjs';
import {indexMechanics} from './brain-mechanics.mjs';
import {recordNativeSnapshot,readPatchChange} from './brain-patches.mjs';
import {saveEvidence,loadEvidence,brainEvidenceView,evidenceProfile} from './brain-evidence.mjs';
const number=x=>typeof x==='number'&&Number.isFinite(x);
const text=x=>typeof x==='string'&&x.trim().length>0;
const modes={pvp:'arena',pve:'campaign'};
const unitConfig=u=>{
 if(!u||!Number.isSafeInteger(u.cardId)||u.cardId<=0||!number(u.level)||!number(u.stars)||typeof u.awakened!=='boolean'||
    !Array.isArray(u.modules)||!Array.isArray(u.selectedLinks)||u.selectedLinks.some(x=>!text(x)))return null;
 if(u.modules.some(m=>!m||!text(m.id)||!number(m.slot)||!number(m.rarity)||!number(m.level)))return null;
 return {cardId:u.cardId,level:u.level,stars:u.stars,awakened:u.awakened,
  modules:u.modules.map(m=>[m.slot,m.id,m.rarity,m.level]).sort((a,b)=>a[0]-b[0]),links:[...u.selectedLinks].sort()};
};
export function journalEvidence(row){
 if(!row||row.resultSource!=='server'||!['win','lose','draw'].includes(row.result)||row.captureQuality!=='start'||
   !text(row.engineVersion)||!text(row.gameVersion)||!text(row.id)||!number(row.accountAwakening)||!number(row.transcendences))return null;
 const mode=row.mode==='pvp'&&row.observedPvp===true?modes.pvp:row.mode==='pve'&&['campaign','tower','raid'].includes(row.submode)?row.submode:null;
 if(!mode||!Array.isArray(row.ownTeam)||!Array.isArray(row.enemyTeam)||row.ownTeam.length!==3||row.enemyTeam.length!==3)return null;
 const own=row.ownTeam.map(unitConfig),enemy=row.enemyTeam.map(unitConfig);
 if(own.some(x=>!x)||enemy.some(x=>!x))return null;
 // Only documented configurations, never a guess about missing opponent equipment.
 const profile=evidenceProfile({gameVersion:row.gameVersion,own,enemy,accountAwakening:row.accountAwakening,transcendences:row.transcendences});
 return {kind:'battle-observation',patch:row.engineVersion,source:'server',mode,roster:'owned',
  event:row.id,profile,team:own.map(x=>x.cardId),enemy:enemy.map(x=>x.cardId),observedAt:row.startedAt,outcome:row.result};
}
export function brainCatalogue({G,B,SAVE,patch,roster='owned'}){
 if(!text(patch))throw Error('Patch natif obligatoire.');
 const graph=buildKnowledgeGraph({G,B,SAVE,rosterMode:roster,version:patch});
 const facts=[];
 const add=(subject,predicate,value)=>{if(typeof value==='string'&&value.length>0&&value.length<=2000||typeof value==='number'&&Number.isFinite(value)||typeof value==='boolean')facts.push({kind:'native-definition',patch,source:'native-catalogue',subject,predicate,value});};
 for(const card of graph.cards){
  add(card.key,'name',card.name);if(roster==='global')add(card.key,'catalogueRarity',card.rarity);
  for(const [k,v] of Object.entries(card.stats))add(card.key,'declared:'+k,v);
  for(const a of card.abilities){add(card.key,'ability:'+a.key+':name',a.name);add(card.key,'ability:'+a.key+':description',a.description);}
 }
 for(const node of graph.nodes){
  if(node.kind==='module'){add(node.key,'name',node.name);add(node.key,'description',node.description);}
  if(node.kind==='collective'){add(node.key,'name',node.name);add(node.key,'declaredStat',node.stat);add(node.key,'declaredPct',node.pct);}
 }
 return {graph,facts};
}
export function refreshBrain(dir,{G,B,SAVE,patch,roster='owned',journal=[],mode=null,profile=null}={}){
 const {graph,facts}=brainCatalogue({G,B,SAVE,patch,roster});
 const observed=(Array.isArray(journal)?journal:[]).map(journalEvidence).filter(Boolean);
 const report=saveEvidence(dir,[...facts,...observed]);
 const mechanics=indexMechanics({graph,G,patch});
 const patchChange=roster==='global'?recordNativeSnapshot(dir,graph,mechanics):readPatchChange(dir);
 return {graph,mechanics,patchChange,report,journalExcluded:(Array.isArray(journal)?journal.length:0)-observed.length,
  knowledge:brainEvidenceView(loadEvidence(dir),{patch,roster,mode,profile})};
}
