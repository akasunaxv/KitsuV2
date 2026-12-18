import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildKnowledgeGraph} from '../src/brain.mjs';
import {projectBrainGraph,BRAIN_VIEW_LIMIT} from '../src/brain-view.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const fixture=()=>buildKnowledgeGraph({rosterMode:'owned',G:{
 CHAR_BY_ID:{1:{n:'Étoile',appearanceRarity:'LR',series:'x'},2:{n:'Autre',appearanceRarity:'MR',series:'x'}},
 LINKS:[{ids:[1,2],name:'Lien',stat:'hp',pct:10}],GEAR:[{id:'m',name:'Module'}],
 passiveOf:()=>({name:'Passif réel',desc:'Description'})
 },SAVE:{owned:{1:1,2:1},gear:{items:[{uid:'u',id:'m',r:2,lv:4}],eq:{1:['u']}}}});
test('Brain view searches accents and displays native exact connections with their sources',()=>{
 const graph=fixture(),r=projectBrainGraph(graph,{query:'etoile',kind:'card'});
 assert.equal(r.matching,1);assert.equal(r.nodes[0].key,'card:1');
 const focus=projectBrainGraph(graph,{focus:'card:1'});
 assert.equal(focus.details.name,'Étoile');
 assert.equal(focus.details.modules[0].level,4);
 assert.ok(focus.details.abilities.some(x=>x.name==='Passif réel'));
 assert.ok(focus.edges.some(e=>e.source==='owned-configuration'));
 assert.ok(focus.edges.some(e=>e.type==='collective-membership'&&e.source==='native-declaration'));
});
test('Brain view is bounded and does not invent edges',()=>{
 const nodes=Array.from({length:500},(_,i)=>({key:'card:'+i,kind:'card',name:'Card '+i}));
 const graph={nodes,edges:[{from:'card:0',to:'card:1',source:'native',type:'series'},{from:'card:0',to:'missing'}]};
 const r=projectBrainGraph(graph,{limit:9999});
 assert.equal(r.nodes.length,BRAIN_VIEW_LIMIT);assert.equal(r.totalNodes,500);
 assert.ok(r.edges.every(e=>nodes.some(n=>n.key===e.to)&&nodes.some(n=>n.key===e.from)));
 assert.equal(projectBrainGraph(graph,{query:'absent'}).nodes.length,0);
 assert.equal(projectBrainGraph(graph,{focus:'card:499'}).details.key,'card:499');
});
test('Brain page is injected into the real dashboard, with local authenticated endpoint',()=>{
 const js=read('../src/brain-dashboard.js'),html=read('../src/dashboard.html'),prepare=read('../src/prepare.cjs'),server=read('../../moteur/serveur.mjs');
 assert.doesNotThrow(()=>new Function('el','button','api',js));
 assert.ok(html.includes("['brain','Kitsu Brain']"));
 assert.ok(prepare.includes('/*__BRAIN_DASHBOARD__*/'));
 assert.ok(prepare.includes("'brain-view.mjs'"));
 assert.ok(server.indexOf("if (!own(req)) return send(res, 403")<server.indexOf("u.pathname === '/api/brain'"));
 assert.ok(js.includes("api('/api/brain?'"));
 assert.ok(js.includes("pointermove"));
 assert.ok(js.includes("keydown"));
 assert.ok(!js.includes('innerHTML'));
});
