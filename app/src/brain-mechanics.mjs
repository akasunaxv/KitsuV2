// Declarative mechanics index. Text tags are search hints, never proof of an effect.
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const normalize=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const patterns=[
 ['damage',/\b(degat[s]?|damage|attaque|attack|dps)\b/],
 ['healing',/\b(soin[s]?|soigne|guerison|heal[s]?|healing|regeneration)\b/],
 ['shield',/\b(bouclier[s]?|barriere[s]?|shield[s]?|barrier[s]?)\b/],
 ['control',/\b(etourdi|etourdissement|stun|silence|freeze|gel|immobilisation)\b/],
 ['energy',/\b(energie|energy|mana)\b/],
 ['speed',/\b(vitesse|speed|spd|initiative)\b/],
 ['critical',/\b(critique[s]?|critical|crit)\b/],
 ['revive',/\b(ressuscite|resurrection|revive|revival)\b/],
 ['defense',/\b(defense|def|armor|armure|reduction)\b/],
 ['health',/\b(pv|hp|sante|health)\b/],
 ['buff',/\b(buff[s]?|bonus|augmentation|boost)\b/],
 ['debuff',/\b(debuff[s]?|malus|affaiblissement)\b/]
];
export function mechanicTags(value){const s=normalize(value);return patterns.filter(([,r])=>r.test(s)).map(([k])=>k)}
const label=x=>typeof x==='string'&&x.trim()?x.trim().slice(0,2000):null;
function moduleText(value,grade){return label(Array.isArray(value)?value[grade-1]:value)}
export function indexMechanics({graph,G,patch}){
 if(!patch||graph?.version!==patch)throw Error('Patch des mécaniques incompatible');
 const cards=graph.cards.map(c=>({id:c.id,name:c.name,rarity:c.rarity,abilities:(c.abilities||[]).map(a=>({
   id:a.key,name:a.name,description:label(a.description),tags:mechanicTags(a.description),source:'native-description',verified:false})),
   collectives:(c.collectives||[]).map(l=>({key:l.key,name:l.name,stat:l.stat,pct:l.pct,verified:false})),equipped:c.modules||[]}));
 const modules=(Array.isArray(G?.GEAR)?G.GEAR:[]).filter(m=>m?.on===true||m?.on===1).flatMap(m=>[1,2,3].map(grade=>{
   const description=moduleText(m.desc??m.description,grade),passive=moduleText(m.pdesc,grade);
   let levelCap=null;try{const x=G.gearLvMax?.(grade);if(Number.isSafeInteger(x)&&x>=0)levelCap=x}catch{}
   return {id:String(m.id),name:label(m.name)||String(m.id),grade,description,passive,levelCap,tags:mechanicTags([description,passive].join(' ')),source:'native-module-definition',verified:false};
 }));
 const collectives=graph.nodes.filter(n=>n.kind==='collective').map(n=>({key:n.key,name:n.name,stat:n.stat,pct:n.pct,cardIds:n.cardIds,source:'native-collective-definition',verified:false}));
 return {patch,roster:graph.rosterMode,cards,modules,collectives,summary:{cards:cards.length,cardsWithDescriptions:cards.filter(c=>c.abilities.some(a=>a.description)).length,
  abilities:cards.reduce((n,c)=>n+c.abilities.length,0),describedAbilities:cards.reduce((n,c)=>n+c.abilities.filter(a=>a.description).length,0),
  moduleGrades:modules.length,describedModuleGrades:modules.filter(m=>m.description||m.passive).length,collectives:collectives.length}};
}
// One hypothesis per declared relationship. No suggested effect size and no hypothetical winning trio.
export function planMechanics(index,{focus=null,limit=24}={}){
 const max=Math.min(80,Math.max(1,Number.isSafeInteger(limit)?limit:24)),tasks=[];
 const cards=index.cards.filter(c=>focus==null||c.id===focus);
 const add=(kind,subject,description,extra={})=>{
  const task={kind,subject,description,...extra,patch:index.patch,roster:index.roster,state:'requires-native-controlled-experiment',verified:false};
  tasks.push({...task,id:hash([task.patch,task.roster,kind,subject]).slice(0,24)});
 };
 for(const c of cards)for(const a of c.abilities)if(a.description)add('passive',[c.id,a.id],a.description,{card:c.name,tags:a.tags});
 const keys=new Set(cards.flatMap(c=>c.collectives.map(l=>l.key)));
 for(const l of index.collectives)if(keys.has(l.key))add('collective',[l.key],l.name,{stat:l.stat,declaredPct:l.pct});
 const equipped=new Set(cards.flatMap(c=>c.equipped.map(m=>String(m.id))));
 for(const m of index.modules)if(focus==null||equipped.has(m.id))add('module',[m.id,m.grade],m.passive||m.description||m.name,{module:m.name,grade:m.grade,tags:m.tags});
 // Round-robin categories; does not confuse text frequency with strategic value.
 const buckets=['passive','collective','module'].map(k=>tasks.filter(t=>t.kind===k)),selected=[];
 for(let i=0;selected.length<max&&buckets.some(b=>i<b.length);i++)for(const b of buckets)if(b[i]&&selected.length<max)selected.push(b[i]);
 return {total:tasks.length,tasks:selected,canAutoExecute:false,reason:'Légalité native, instrumentation et validation PvP nécessaires'};
}
