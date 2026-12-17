// World Arena: explicit reference account, never the player's actual save.
export function worldArenaProfile(){
  return {owned:{},lv:{},stars:{},lk:{},rb:{n:9},eveil:{aw:0,cartes:[]}};
}
const WORLD_ARENA_RARITIES = new Set(['MR','LR-X','LR']);
function worldArenaRarity(c){
  if(c.appearanceRarity==='MR'||c.appearanceRarity==='LR-X')return c.appearanceRarity;
  return c.r==='M'?(c.awakenX?'LR-X':'LR'):c.r==='L'?(c.awakenX?'UR-X':'UR'):c.r==='E'?(c.awakenX?'SSR-X':'SSR'):c.r;
}
function seriesOf(c){
  const x=c?.seriesKey??c?.series??c?.serie??c?.franchise??null;
  if(typeof x==='string'||typeof x==='number')return String(x);
  return x?.id??x?.name??x?.n??null;
}
export function worldArenaCards(G){
  return Object.entries(G.CHAR_BY_ID||{}).filter(([id,c])=>Number.isSafeInteger(+id)&&c&&!c.prototype)
    .flatMap(([id,c])=>{
      id=+id;
      const rarity=worldArenaRarity(c);
      if(!WORLD_ARENA_RARITIES.has(rarity))return [];
      const awakened=rarity==='LR-X',lv=awakened?100:99;
      return [{id,name:c.n,img:c.img,rarity,base:G.baseCardId(id),awakened,aw:0,slots:Math.min(awakened?2:1,G.gearSlots(awakened)),stars:0,lv,level:lv,power:G.cardPower(id),seriesKey:seriesOf(c)}];
    }).sort((a,b)=>a.id-b.id);
}

const normalizeName=value=>String(value||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const REFERENCE_SPECS=[
  {label:'Kanki MR + Kanki LR-X + Ousen',slots:[
    {label:'Kanki MR',aliases:['kanki'],rarity:'MR'},
    {label:'Kanki LR-X',aliases:['kanki'],rarity:'LR-X'},
    {label:'Ousen',aliases:['ousen','ou sen']}
  ]},
  {label:'Gojo (Combat final) + Satoru Gojou + Kenjaku (Halloween)',slots:[
    {label:'Gojo Combat final',aliases:['gojo combat final','combat final']},
    {label:'Satoru Gojou',aliases:['satoru gojou','satoru gojo']},
    {label:'Kenjaku Halloween',aliases:['kenjaku halloween','kenjaku']}
  ]},
  {label:'Jinbe + Kaido hybride + Luffy Gear 4',slots:[
    {label:'Jinbe',aliases:['jinbe','jinbei']},
    {label:'Kaido forme hybride',aliases:['kaido forme hybride','kaido hybrid','kaido hybride']},
    {label:'Luffy Gear 4',aliases:['luffy gear 4','luffy gear fourth']}
  ]},
  {label:'Power / Denji x2 / Deku / Shigaraki',pool:[
    {label:'Power',aliases:['power demon du sang','power']},
    {label:'Denji Demon-T.',aliases:['denji demon t','denji demon']},
    {label:'Denji Chainsaw Man',aliases:['denji chainsaw man']},
    {label:'Deku Gearshift',aliases:['deku gearshift','izuku midoriya gearshift']},
    {label:'Shigaraki éveillé',aliases:['shigaraki eveille','tomura shigaraki eveille']}
  ]},
  {label:'Lucifero / Jiren / Goku Ultra Instinct / Super Vegetto',pool:[
    {label:'Lucifero',aliases:['lucifero']},
    {label:'Jiren Full Power',aliases:['jiren full power']},
    {label:'Son Goku Ultra Instinct',aliases:['son goku ultra instinct','goku ultra instinct']},
    {label:'Super Vegetto',aliases:['super vegetto','super vegito']}
  ]},
  {label:'Ban Purgatory / Escanor / Rudeus',pool:[
    {label:'Ban Purgatory',aliases:['ban purgatory']},
    {label:'Escanor The One Ultimate',aliases:['escanor the one ultimate']},
    {label:'Escanor',aliases:['escanor'],exclude:['the one ultimate']},
    {label:'Rudeus Armure magique',aliases:['rudeus armure magique','rudeus magic armor']}
  ]},
  {label:'Reinhard x2 + Subaru',slots:[
    {label:'Reinhard 1',aliases:['reinhard van astrea','reinhard']},
    {label:'Reinhard 2',aliases:['reinhard van astrea','reinhard']},
    {label:'Subaru Retour par la mort',aliases:['subaru natsuki','subaru retour par la mort','subaru']}
  ]}
];
const MADARA_ANCHOR={label:'Madara Uchiha',aliases:['madara uchiha','madara']};
function findCards(cards,spec){
  const aliases=(spec.aliases||[]).map(normalizeName).filter(Boolean);
  const excludes=(spec.exclude||[]).map(normalizeName).filter(Boolean);
  return cards.filter(c=>{
    const name=normalizeName(c.name);
    return aliases.some(a=>name.includes(a))&&(!spec.rarity||c.rarity===spec.rarity)&&!excludes.some(x=>name.includes(x));
  });
}
function combinationsOfThree(rows){
  const out=[];
  for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++)for(let k=j+1;k<rows.length;k++)out.push([rows[i],rows[j],rows[k]]);
  return out;
}
// These are candidate seeds, never guaranteed recommendations. The native simulator decides their rank.
export function worldReferenceCompositions(cards,legal=()=>true){
  const teams=[],seen=new Set(),groups=[];
  const add=(team)=>{
    if(team.length!==3||new Set(team.map(c=>c.id)).size!==3)return false;
    const ids=team.map(c=>c.id).sort((a,b)=>a-b),key=ids.join(',');
    if(seen.has(key))return true;
    if(!legal(team))return false;
    seen.add(key);teams.push(ids);return true;
  };
  for(const spec of REFERENCE_SPECS){
    let matched=[],missing=[],candidateCount=0,legalCount=0,rejectedCount=0;
    if(spec.slots){
      const pools=spec.slots.map(slot=>findCards(cards,slot)),groupKeys=new Set();
      matched=[...new Map(pools.flat().map(c=>[c.id,c])).values()];
      pools.forEach((pool,i)=>{if(!pool.length)missing.push(spec.slots[i].label);});
      if(!missing.length){
        const walk=(index,chosen)=>{
          if(index===pools.length){
            const key=chosen.map(c=>c.id).sort((a,b)=>a-b).join(',');
            if(groupKeys.has(key))return;
            groupKeys.add(key);candidateCount++;
            if(add(chosen))legalCount++;else rejectedCount++;
            return;
          }
          for(const c of pools[index])if(!chosen.some(x=>x.id===c.id))walk(index+1,[...chosen,c]);
        };
        walk(0,[]);
        if(candidateCount===0)missing.push('versions distinctes requises');
      }
    }else{
      const pool=[...new Map(spec.pool.flatMap(slot=>findCards(cards,slot)).map(c=>[c.id,c])).values()];
      const groupKeys=new Set();matched=pool;
      for(const slot of spec.pool)if(!findCards(cards,slot).length)missing.push(slot.label);
      if(pool.length>=3){
        for(const team of combinationsOfThree(pool)){
          const key=team.map(c=>c.id).sort((a,b)=>a-b).join(',');
          if(groupKeys.has(key))continue;
          groupKeys.add(key);candidateCount++;
          if(add(team))legalCount++;else rejectedCount++;
        }
      }else if(!missing.length)missing.push('au moins trois cartes distinctes');
    }
    groups.push({label:spec.label,matched:matched.map(c=>c.name),missing,candidateCount,legalCount,rejectedCount,status:legalCount?'candidates':missing.length?'incomplet':'aucune équipe légale'});
  }
  const anchors=findCards(cards,MADARA_ANCHOR);
  return {teams,anchors:anchors.map(c=>c.id),anchorNames:anchors.map(c=>c.name),groups};
}

// Bounded sampler: native links/series create synergy candidates before the generic fallback.
export function worldCandidates(cards,legal,perCard=6,salt=0,options={}){
  if(cards.length<3)return [];
  const sorted=[...cards].sort((a,b)=>b.power-a.power||a.id-b.id),cheap=[...sorted].reverse(),n=cards.length;
  const byId=new Map(cards.map(c=>[c.id,c])),byBase=new Map(),seen=new Set(),out=[];
  for(const card of cards){
    for(const key of new Set([Number(card.base??card.id),Number(card.id)])){
      if(!Number.isSafeInteger(key))continue;
      const group=byBase.get(key)||[];
      group.push(card);byBase.set(key,group);
    }
  }
  const coverage=new Map(cards.map(c=>[c.id,0]));
  const add=team=>{
    if(!Array.isArray(team)||team.length!==3||team.some(x=>!x)||new Set(team.map(x=>x.id)).size!==3)return false;
    if(!options.allowVariantDuplicates&&new Set(team.map(x=>x.base)).size!==3)return false;
    const ordered=[...team].sort((x,y)=>x.id-y.id),key=ordered.map(x=>x.id).join(',');
    if(seen.has(key)||!legal(ordered))return false;
    seen.add(key);out.push(ordered);
    for(const c of ordered)coverage.set(c.id,(coverage.get(c.id)||0)+1);
    return true;
  };
  for(const ids of options.seedTeams||[]){
    const team=ids.map(id=>byId.get(Number(id))).filter(Boolean);
    if(team.length===3)add(team);
  }
  const pairScores=new Map(),neighbors=new Map();
  const pairKey=(a,b)=>a<b?a+':'+b:b+':'+a;
  const addPair=(a,b,weight)=>{
    if(a===b||!byId.has(a)||!byId.has(b))return;
    const key=pairKey(a,b);pairScores.set(key,(pairScores.get(key)||0)+weight);
    neighbors.get(a)||neighbors.set(a,new Set());neighbors.get(b)||neighbors.set(b,new Set());
    neighbors.get(a).add(b);neighbors.get(b).add(a);
  };
  for(const link of options.links||[]){
    if(!Array.isArray(link?.ids))continue;
    const pools=[...new Set(link.ids.map(Number))].map(id=>byBase.get(id)||[]).filter(group=>group.length);
    const pct=Number(link.pct)||0,weight=1+Math.min(1,Math.max(0,pct)/100);
    for(let i=0;i<pools.length;i++)for(let j=i+1;j<pools.length;j++)
      for(const left of pools[i])for(const right of pools[j])addPair(left.id,right.id,weight);
  }
  const series=new Map();
  for(const c of cards){
    const key=c.seriesKey??seriesOf(c);
    if(key==null||key==='')continue;
    const group=series.get(String(key))||[];group.push(c.id);series.set(String(key),group);
  }
  for(const group of series.values()){
    const top=[...group].sort((a,b)=>byId.get(b).power-byId.get(a).power||a-b).slice(0,24);
    for(const id of group)for(const other of top)if(id!==other)addPair(id,other,0.2);
  }
  const scorePair=(a,b)=>pairScores.get(pairKey(a,b))||0;
  const priority=new Set((options.anchors||[]).map(Number));
  for(const a of cards){
    const near=[...(neighbors.get(a.id)||[])].sort((x,y)=>scorePair(a.id,y)-scorePair(a.id,x)||byId.get(y).power-byId.get(x).power||x-y);
    const candidates=new Map(),maxPartner=Math.min(12,near.length);
    for(let i=0;i<maxPartner;i++){
      const b=near[i],thirds=[...(new Set([...(neighbors.get(a.id)||[]),...(neighbors.get(b)||[])]))]
        .filter(id=>id!==a.id&&id!==b)
        .sort((x,y)=>(scorePair(a.id,y)+scorePair(b,y))-(scorePair(a.id,x)+scorePair(b,x))||byId.get(y).power-byId.get(x).power)
        .slice(0,32);
      for(const c of thirds){
        const score=scorePair(a.id,b)+scorePair(a.id,c)+scorePair(b,c);
        if(score<=0)continue;
        const ids=[a.id,b,c].sort((x,y)=>x-y),key=ids.join(',');
        if(!candidates.has(key))candidates.set(key,{team:ids.map(id=>byId.get(id)),score});
      }
    }
        const target=perCard*(priority.has(a.id)?2:1);
    for(const candidate of [...candidates.values()].sort((x,y)=>y.score-x.score||y.team.reduce((s,c)=>s+c.power,0)-x.team.reduce((s,c)=>s+c.power,0))){
      if((coverage.get(a.id)||0)>=target)break;
      add(candidate.team);
    }
  }
  for(let i=0;i<n;i++){
    const a=cards[i],target=perCard*(priority.has(a.id)?2:1);
    for(let j=0;j<Math.min(n*2,96)&&coverage.get(a.id)<target;j++){
      const b=j%3===0?sorted[(i+j*7+salt)%n]:cards[(i+j*13+1+salt)%n];
      const c=j%3===1?cheap[(i+j*11+salt)%n]:cards[(i*3+j*17+2+salt)%n];
      add([a,b,c]);
    }
    if(!coverage.get(a.id)){
      const limit=Math.min(32,n);
      outer:for(let j=0;j<limit;j++)for(let k=j+1;k<limit;k++){
        if(add([a,cheap[j],cheap[k]]))break outer;
      }
    }
  }
  return out;
}

// Alternative six-link selections. Each policy is still judged by the real duel simulator.
export function worldLinkVariants(G,ids,limit=6){
  if(!Array.isArray(ids)||ids.length!==3||typeof G?.activeLinks!=='function'||typeof G?.linkPlan!=='function'||typeof G?.linkKey!=='function')return [];
  const active=G.activeLinks(ids)||[],cap=Math.max(1,Number(G.LINK_CAP)||6);
  const policies=[
    null,
    {atk:1,crit:.75,energy:.4,spd:.15},
    {def:1,hp:1,spd:.25},
    {spd:1,energy:.6},
    {crit:1,atk:.35,energy:.3},
    {energy:1,spd:.35}
  ];
  const out=[],seen=new Set();
  for(const weights of policies){
    try{
      const selected={};
      if(weights)for(const id of ids){
        const base=Number(G.baseCardId?.(id)??id);
        const links=active.filter(l=>l.ids?.some(x=>Number(x)===Number(id)||Number(x)===base)).slice().sort((a,b)=>{
          const score=l=>Math.max(0,Number(G.linkPct?.(l,ids)??l.pct)||0)*(weights[l.stat]||0);
          return score(b)-score(a)||(Number(b.pct)||0)-(Number(a.pct)||0)||String(G.linkKey(a)).localeCompare(String(G.linkKey(b)));
        });
        selected[id]=links.slice(0,cap).map(G.linkKey);
      }
      const plan=G.linkPlan(ids,selected),kept={};
      for(const id of ids)kept[id]=(plan.kept?.[id]||[]).map(G.linkKey);
      const key=JSON.stringify(ids.map(id=>kept[id]));
      if(!seen.has(key)){seen.add(key);out.push(kept);}
      if(out.length>=Math.max(1,Math.min(12,limit)))break;
    }catch{/* A policy unsupported by this game patch is skipped safely. */}
  }
  return out;
}
export function worldLinkDetails(G,team){
  if(!Array.isArray(team)||team.length!==3||typeof G?.activeLinks!=='function')return team;
  const ids=team.map(c=>c.id),active=G.activeLinks(ids)||[];
  return team.map(c=>{
    const selected=new Set(c.lk||[]);
    const linkDetails=active.filter(l=>selected.has(G.linkKey(l))).map(l=>({
      name:l.name||G.linkKey(l),series:l.series||'',stat:l.stat||'',pct:Number(G.linkPct?.(l,ids)??l.pct)||0
    }));
    return {...c,linkDetails};
  });
}
export function observedWorldOpponents(rows,cards,limit=12,version=null){
  const allowed=new Set(cards.map(c=>c.id)),groups=new Map();
  for(const row of rows||[]){
    if((version!=null&&row?.version!==version)||row?.mode!=='arena'||!Array.isArray(row.enemy)||row.enemy.length!==3)continue;
    const ids=row.enemy.map(Number);
    if(ids.some(id=>!Number.isSafeInteger(id)||!allowed.has(id))||new Set(ids).size!==3)continue;
    const key=[...ids].sort((a,b)=>a-b).join(',');
    const entry=groups.get(key)||{ids:[...ids],matches:0,wins:0,lastSeen:0};
    entry.matches++;entry.wins+=Number(row.win===1||row.win===true);
    entry.lastSeen=Math.max(entry.lastSeen,Number(row.t)||0);
    groups.set(key,entry);
  }
  return [...groups.values()].sort((a,b)=>b.matches-a.matches||b.lastSeen-a.lastSeen||a.ids.join(',').localeCompare(b.ids.join(','))).slice(0,Math.max(0,limit));
}

// Screening samples use pairs of sides against the same opponent. Explicit duels rotate all four side/order combinations.
export function worldTrialPlan(i,num,fieldLength,explicit=false){
  if(!Number.isInteger(i)||i<0||i>=num||!Number.isInteger(fieldLength)||fieldLength<1)throw Error('Échantillon Arène invalide');
  if(explicit)return {index:0,swap:i%2===1,reverse:Math.floor(i/2)%2===1};
  const pairs=Math.ceil(num/2),group=Math.floor(i/2),span=Math.min(pairs,fieldLength);
  const index=Math.min(fieldLength-1,Math.floor(((group%span+.5)*fieldLength)/span));
  const reverse=(Math.floor(group/span)+group%span)%2===1;
  return {index,swap:i%2===1,reverse};
}
export function wilson(wins,n){
  if(!Number.isInteger(n)||n<=0||!Number.isInteger(wins)||wins<0||wins>n)return null;
  const z=1.959963984540054,p=wins/n,d=1+z*z/n;
  const m=(p+z*z/(2*n))/d,h=z*Math.sqrt((p*(1-p)+z*z/(4*n))/n)/d;
  return [Math.max(0,m-h),Math.min(1,m+h)];
}
export function worldSummary(rows){
  const n=rows.reduce((s,x)=>s+x.n,0),wins=rows.reduce((s,x)=>s+x.points,0),unresolved=rows.reduce((s,x)=>s+(x.unresolved||0),0);
  return {n,wins,losses:n-wins-unresolved,unresolved,interval:wilson(wins,n),duelsWon:rows.filter(x=>x.points>x.n/2).length,duels:rows.length};
}
export function worldFixedBatches(team,enemy,num,offset,evaluate,cache=null){
 if(!Number.isSafeInteger(num)||num<=0||!Number.isSafeInteger(offset))throw Error('Budget de duel invalide');
 const result={n:0,wins:0,unresolved:0,fast:0,hp:0,turns:0,newTrials:0,reusedTrials:0};
 const identity=cache?JSON.stringify(['world-fixed-v1',team,enemy,offset]):null;
 const good=(x,n)=>x&&x.n===n&&Number.isInteger(x.wins)&&x.wins>=0&&Number.isInteger(x.unresolved)&&x.unresolved>=0&&x.wins+x.unresolved<=n&&Number.isInteger(x.fast)&&x.fast>=0&&x.fast<=x.wins&&Number.isFinite(x.hp)&&x.hp>=0&&x.hp<=n+1e-8&&Number.isFinite(x.turns)&&x.turns>=0;
 for(let start=0;start<num;start+=16){
  const n=Math.min(16,num-start),key=identity?identity+':'+start+':'+n:null;
  let block=key?cache.get(key):null;
  if(good(block,n)){result.reusedTrials+=n;}
  else{
   block={n,wins:0,unresolved:0,fast:0,hp:0,turns:0};
   for(let i=start;i<start+n;i++){
    const seed=(Math.imul(i+1,1580030173)^Math.imul(offset,2971215073))>>>0;
    const r=evaluate(seed,i%2===1,Math.floor(i/2)%2===1);
    block.wins+=r.win;block.unresolved+=r.unresolved;block.fast+=r.fast;block.hp+=r.hp;block.turns+=r.turns;
   }
   if(!good(block,n))throw Error('Résultat du moteur Arène invalide');
   result.newTrials+=n;
   if(key)cache.set(key,block);
  }
  for(const k of ['n','wins','unresolved','fast','hp','turns'])result[k]+=block[k];
 }
 return result;
}
export function splitWorldPanels(panels){
  if(panels.some(p=>['observed','reference','generated'].includes(p?.source))){
    const observed=panels.filter(p=>p.source==='observed').slice(0,12);
    const reference=panels.filter(p=>p.source==='reference');
    const generated=panels.filter(p=>p.source==='generated');
    const validationNeeded=Math.max(0,24-observed.length-reference.length);
    return {
      screen:generated.slice(0,12),
      ranking:[...observed,...reference,...generated.slice(12,12+validationNeeded)],
      audit:generated.slice(12+validationNeeded,24+validationNeeded)
    };
  }
  if(panels.length>=12)return {
    screen:panels.filter((_,i)=>i%2===0&&i%6!==0),
    ranking:panels.filter((_,i)=>i%2===1),
    audit:panels.filter((_,i)=>i%6===0)
  };
  if(panels.length>=4)return {screen:panels.filter((_,i)=>i%2===0),ranking:panels.filter((_,i)=>i%2===1),audit:[]};
  return {screen:panels,ranking:panels,audit:[]};
}
export function diverseWorldRows(rows,limit,order){
  const ranked=[...rows].sort(order),quota=Math.min(Math.floor(limit/4),Math.max(0,ranked.length-limit));
  const chosen=ranked.slice(0,limit-quota),rest=ranked.slice(limit-quota),frequency=new Map();
  const add=x=>{for(const c of x.t)frequency.set(c.id,(frequency.get(c.id)||0)+1);};
  chosen.forEach(add);
  while(chosen.length<limit&&rest.length){
    const floor=rest[0].score-.25;let best=0,bestNovelty=-Infinity;
    for(let i=0;i<rest.length&&rest[i].score>=floor;i++){
      const novelty=rest[i].t.reduce((s,c)=>s+1/(1+(frequency.get(c.id)||0)),0);
      if(novelty>bestNovelty){bestNovelty=novelty;best=i;}
    }
    const row=rest.splice(best,1)[0];chosen.push(row);add(row);
  }
  return chosen.sort(order);
}
