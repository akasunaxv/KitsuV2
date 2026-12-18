const list = x => Array.isArray(x) ? x : [];
const idOK = x => Number.isSafeInteger(x)&&x>0;
const text = x => typeof x==='string' ? x.trim().slice(0,160) : '';
const count = x => Number.isSafeInteger(x)&&x>=0;
const card = c => ({id:c.id,name:text(c.name),rarity:text(c.rarity),level:count(c.lv)?c.lv:null,
 modules:list(c.gear).slice(0,2).filter(g=>text(g?.name)).map(g=>({name:text(g.name),grade:text(g.grade),level:count(g.lv)?g.lv:null}))});
export function coachOverview({plan=null,report=null,engineVersion,catalogue=null}={}) {
 const names=Object.create(null), wanted=new Set([plan?.cible?.id,...list(plan?.suite).flat(),...list(plan?.garder?.ids)].filter(idOK));
 for(const id of wanted){const name=text(catalogue?.[id]?.n);if(name)names[id]=name;}
 const data=report?.modulesV2, roster=[report?.rosterMode,data?.rosterMode,data?.manifest?.rosterMode].filter(x=>x!=null);
 if(!engineVersion||report?.version!==engineVersion||!roster.length||!roster.every(x=>x==='global')||![64,128,256].includes(data?.n)){
   return {names,campaign:null};
 }
 const worlds=[],extreme=[];
 for(const raw of list(data.worlds)){
   if(worlds.length===64)break;
   const name=text(raw?.name);
   if(!name||!count(raw.safe)||!count(raw.total)||raw.safe>raw.total)continue;
   const cards=list(raw.cards).filter(c=>c&&idOK(c.id)&&text(c.name)).slice(0,3).map(card);
   for(const c of cards)if(wanted.has(c.id)&&!names[c.id])names[c.id]=c.name;
   worlds.push({name,safe:raw.safe,total:raw.total,cards:cards.length===3&&new Set(cards.map(c=>c.id)).size===3?cards:[]});
   for(const d of list(raw.details)){
     if(d?.k!==2||!count(d.points)||d.points*10>=data.n*9||d.alternative?.rescue)continue;
     const title=text(d.title)||(count(d.index)?'Étape '+(d.index+1):'Combat');
     const fight={world:name,title,stars:d.points};
     const at=extreme.findIndex(f=>f.stars>fight.stars);
     if(at>=0)extreme.splice(at,0,fight);else if(extreme.length<6)extreme.push(fight);
     if(extreme.length>6)extreme.pop();
   }
 }
 return {names,campaign:worlds.length?{date:report.date??null,attempts:data.n,worlds,extreme}:null};
}
const exportFields=['t','script','owned','lv','stars','team','acct','lk','gear','pve','tower','rb','kiSpent','ki','collection','albumsV1','ticketsLR','lrx','eveil','puissance','guild','worldboss','market','pain','W','cardAwakenings'];
export function coachLocalBackup(save){
 if(!save?.owned||!save?.lv||!Object.keys(save.owned).length)return null;
 return Object.fromEntries(exportFields.filter(k=>Object.hasOwn(save,k)).map(k=>[k,save[k]]));
}
