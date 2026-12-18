import test from 'node:test';
import assert from 'node:assert/strict';
import {
  worldCandidates,
  worldCampaignCandidates,
  countLegalWorldTeams,
  worldLinkVariants,
  worldLinkDetails,
  observedWorldOpponents,
  splitWorldPanels
} from '../src/arena-world.mjs';
import {valid} from '../src/search.mjs';

const card=(id,name,rarity='LR',seriesKey=null)=>({id,name,rarity,base:id,power:100,seriesKey});

test('Global PvP accepts different forms of the same character when native role rules allow them',()=>{
  const team=[{id:1,base:77,g:[]},{id:2,base:77,g:[]},{id:3,base:3,g:[]}];
  const G={pvpRoleOver:()=>false,teamPowerSum:()=>30,gearPlace:()=>false,gearTeamClash:()=>false,gearPower:()=>0};
  assert.equal(valid(G,team,64,true),false);
  assert.equal(valid(G,team,64,true,true),true);
  G.pvpRoleOver=()=>true;
  assert.equal(valid(G,team,64,true,true),false);
});

test('Synergy graph maps static base-ID links onto every card variant',()=>{
  const cards=[{...card(1,'A'),base:77},{...card(2,'A awakened','LR-X'),base:77},{...card(3,'B'),base:88},{...card(4,'C'),base:99}];
  const rows=worldCandidates(cards,()=>true,1,0,{links:[{ids:[77,88],pct:20},{ids:[77,99],pct:15},{ids:[88,99],pct:10}]});
  assert.ok(rows.some(team=>team.map(c=>c.id).sort((a,b)=>a-b).join(',')==='1,3,4'));
  assert.ok(rows.some(team=>team.map(c=>c.id).sort((a,b)=>a-b).join(',')==='2,3,4'));
});

test('Synergy graph candidates include linked pairs and their linked third partner',()=>{
  const cards=[card(1,'A'),card(2,'B'),card(3,'C'),card(4,'D')];
  const links=[
    {ids:[1,2],pct:20},
    {ids:[1,3],pct:15},
    {ids:[2,3],pct:10}
  ];
  const rows=worldCandidates(cards,()=>true,1,0,{links});
  assert.ok(rows.some(team=>team.map(c=>c.id).sort((a,b)=>a-b).join(',')==='1,2,3'));
  const variantCards=[card(11,'Variant A','MR'),{...card(12,'Variant A awakened','LR-X'),base:11},card(13,'Partner C','LR')];
  const variants=worldCandidates(variantCards,()=>true,1,0,{seedTeams:[[11,12,13]],allowVariantDuplicates:true});
  assert.ok(variants.some(team=>team.map(c=>c.id).sort((a,b)=>a-b).join(',')==='11,12,13'));
});

test('Observed PvP opponents are grouped by their actual enemy trio only',()=>{
  const cards=[card(1,'A'),card(2,'B'),card(3,'C'),card(4,'D')];
  const rows=[
    {mode:'arena',version:'patch-2',enemy:[1,2,3],win:1,t:10},
    {mode:'arena',version:'patch-2',enemy:[3,2,1],win:0,t:20},
    {mode:'campaign',version:'patch-2',enemy:[1,2,3],win:1,t:30},
    {mode:'arena',version:'patch-1',enemy:[1,2,3],win:1,t:35},
    {mode:'arena',version:'patch-2',enemy:[1,2,99],win:1,t:40}
  ];
  const result=observedWorldOpponents(rows,cards,12,'patch-2');
  assert.equal(result.length,1);
  assert.equal(result[0].matches,2);
  assert.equal(result[0].wins,1);
  assert.equal(result[0].lastSeen,20);
});

test('Observed validation, synthetic screening and audit panels are disjoint',()=>{
  const panels=[
    {source:'observed',title:'Observed A'},
    {source:'observed',title:'Observed B'},
    ...Array.from({length:3},(_,i)=>({source:'reference',title:'Reference '+i})),
    ...Array.from({length:46},(_,i)=>({source:'generated',title:'Generated '+i}))
  ];
  const split=splitWorldPanels(panels);
  assert.equal(split.screen.length,12);
  assert.equal(split.ranking.length,24);
  assert.equal(split.audit.length,12);
  assert.equal(split.ranking.filter(x=>x.source==='observed').length,2);
  assert.equal(split.ranking.filter(x=>x.source==='reference').length,3);
  const keys=parts=>new Set(parts.map(x=>x.title));
  const screen=keys(split.screen),ranking=keys(split.ranking),audit=keys(split.audit);
  for(const key of screen)assert.ok(!ranking.has(key)&&!audit.has(key));
  for(const key of ranking)assert.ok(!audit.has(key));
});

test('PvP link policies resolve links stored on base IDs for awakened variants',()=>{
  const links=[
    {key:'off',name:'Lien offensif',ids:[77,88],stat:'atk',pct:20},
    {key:'def',name:'Lien défensif',ids:[77,99],stat:'def',pct:20}
  ];
  const base={11:77,12:77,13:88,14:99};
  const G={
    LINK_CAP:1,
    baseCardId:id=>base[id]??id,
    activeLinks:ids=>{
      const present=new Set(ids.map(id=>base[id]??id));
      return links.filter(l=>l.ids.filter(id=>present.has(id)).length>=2);
    },
    linkKey:l=>l.key,
    linkPct:l=>l.pct,
    linkPlan(ids,selected){
      const active=this.activeLinks(ids),kept={};
      for(const id of ids){
        const b=this.baseCardId(id),available=active.filter(l=>l.ids.includes(b)),choices=selected[id]||[];
        kept[id]=choices.length?available.filter(l=>choices.includes(l.key)):available.slice(0,1);
      }
      return {kept};
    }
  };
  const plans=worldLinkVariants(G,[12,13,14],6);
  assert.ok(plans.some(p=>p[12].includes('off')));
  assert.ok(plans.some(p=>p[12].includes('def')));
  const detailed=worldLinkDetails(G,[{id:12,lk:plans.at(-1)[12]},{id:13,lk:plans.at(-1)[13]},{id:14,lk:plans.at(-1)[14]}]);
  assert.ok(detailed[0].linkDetails.length>0);
});

test('PvP link policies return distinct legal plans and readable active links',()=>{
  const links=[
    {key:'atk',name:'Lien offensif',ids:[1,2],stat:'atk',pct:20},
    {key:'def',name:'Lien défensif',ids:[1,3],stat:'def',pct:20},
    {key:'crit',name:'Lien critique',ids:[1,2],stat:'crit',pct:15}
  ];
  const G={
    LINK_CAP:1,
    activeLinks:ids=>links.filter(l=>l.ids.every(id=>ids.includes(id))),
    linkKey:l=>l.key,
    linkPct:l=>l.pct,
    linkPlan(ids,selected){
      const active=this.activeLinks(ids),kept={};
      for(const id of ids){
        const choices=selected[id]||[];
        const available=active.filter(l=>l.ids.includes(id));
        kept[id]=choices.length?available.filter(l=>choices.includes(l.key)):available.slice(0,1);
      }
      return {kept};
    }
  };
  const plans=worldLinkVariants(G,[1,2,3],6);
  assert.ok(plans.length>=2);
  assert.ok(plans.every(p=>[1,2,3].every(id=>p[id].length<=1)));
  const team=[1,2,3].map(id=>({id,lk:plans.at(-1)[id]}));
  const detailed=worldLinkDetails(G,team);
  assert.ok(detailed.some(c=>c.linkDetails.some(l=>l.name==='Lien défensif')));
});

test('Global campaign candidate builder passes real series and link graphs into the sampler',()=>{
 const G={
  CHAR_BY_ID:{
   1:{n:'A',r:'M',series:{id:'series-a'}},
   2:{n:'B',r:'M',series:{id:'series-a'}},
   3:{n:'C',r:'M',series:{id:'series-a'}},
   4:{n:'D',r:'M',series:{id:'series-b'}}
  },
  baseCardId:id=>id,
  gearSlots:()=>1,
  cardPower:id=>100-id,
  LINKS:[
   {ids:[1,2],pct:20,name:'A+B'},
   {ids:[1,3],pct:15,name:'A+C'},
   {ids:[2,3],pct:10,name:'B+C'},
   {ids:[1,999],pct:99,name:'Outside catalogue'}
  ]
 };
 const result=worldCampaignCandidates(G,[1,2,3,4],()=>true,{perCard:1,salt:71});
 assert.equal(result.cards.length,4);
 assert.equal(result.links.length,3);
 assert.equal(result.seriesGroups,2);
 assert.ok(result.teams.some(team=>team.map(c=>c.id).sort((a,b)=>a-b).join(',')==='1,2,3'));
 assert.ok(result.anchors.includes(1));
});

test('Global exhaustive count visits every legal triple exactly once',()=>{
 assert.equal(countLegalWorldTeams(4,()=>true),4);
 assert.equal(countLegalWorldTeams(4,(a,b,c)=>a===0||b===0||c===0),3);
 assert.equal(countLegalWorldTeams(3,()=>false),0);
 assert.equal(countLegalWorldTeams(587,()=>true),33538245);
});
