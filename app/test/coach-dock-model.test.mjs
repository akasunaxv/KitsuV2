import { strict as assert } from 'node:assert';
import test from 'node:test';
import { coachDockModel } from '../src/coach-dock-model.mjs';
const cards=[{name:'Ri Boku',rarity:'LR-X',lv:100,gear:[{name:'Samehada',grade:'Épique',lv:3}]},{name:'Kanki',lv:100},{name:'Général brigand',lv:99}];
const report=(roster,worlds,version='current')=>({version,rosterMode:roster,date:'2026-12-18T12:00:00Z',modulesV2:{n:64,fingerprint:'profile-a',manifest:{rosterMode:roster},worlds}});
const fairy={id:'ft',name:'Fairy Tail',safe:1673,total:1800,cards,details:[{k:2,points:57,title:'combat limite',index:3},{k:2,points:58,title:'au seuil'},{k:2,points:32,alternative:{rescue:true}},{k:1,points:40}]};
const kingdom={id:'kingdom',name:'Kingdom',safe:1207,total:1272,cards};
const inputs={engineVersion:'current',collectionProfile:'profile-a',reports:{owned:report('owned',[kingdom]),global:report('global',[fairy,kingdom])}};
test('Composition et modules reprennent les données mesurées du bon rapport',()=>{
 const dock=coachDockModel({...inputs,roster:'global',worldId:'ft'});
 assert.equal(dock.equipe.cards.length,3);assert.equal(dock.equipe.cards[0].modules[0].name,'Samehada');
 assert.equal(dock.equipe.cards[0].level,100);
 assert.deepEqual(dock.plan.coverage,{safe:2880,total:3072,missed:192});
 assert.equal(dock.plan.attemptsPerFight,64);
});
test('Roadmap : monde prioritaire et combats Cauchemar extrême non résolus',()=>{
 const dock=coachDockModel({...inputs,roster:'global'});
 assert.equal(dock.roadmap.priority[0].id,'ft');assert.equal(dock.roadmap.priority[0].missed,127);
 assert.deepEqual(dock.roadmap.cauchemarExtreme.map(d=>[d.title,d.stars,d.attempts]),[['combat limite',57,64]]);
});
test('Global indépendant de toute nouvelle synchronisation personnelle',()=>{
 assert.equal(coachDockModel({...inputs,roster:'owned',collectionProfile:'new'}).plan.state,'stale-collection');
 assert.equal(coachDockModel({...inputs,roster:'global',collectionProfile:null}).plan.state,'ready');
 assert.equal(coachDockModel({...inputs,roster:'global',reports:{global:inputs.reports.owned}}).plan.state,'wrong-roster');
});
test('Le Coach ne réutilise pas un rapport d’un patch différent',()=>{
 const dock=coachDockModel({...inputs,engineVersion:'new-patch'});
 assert.equal(dock.plan.state,'stale-engine');assert.equal(dock.plan.coverage,null);
 assert.deepEqual(dock.equipe.cards,[]);
});
test('Un monde ou un essai absent ne produit pas de composition fictive',()=>{
 assert.equal(coachDockModel({...inputs,worldId:'unknown'}).equipe.state,'world-or-team-missing');
 assert.equal(coachDockModel().plan.state,'absent');
 assert.throws(()=>coachDockModel({roster:'mixed'}),TypeError);
});
test('Le relais n’est jamais confondu avec un conseil en direct',()=>{
 const dock=coachDockModel({relayConnected:true,coachReady:false});
 assert.equal(dock.sante.relayConnected,true);assert.equal(dock.sante.coachReady,false);
 assert.equal(dock.combat.state,'unavailable');assert.equal(dock.combat.suggestion,null);
});
test('Tirage suit seulement une mesure actuelle et Avenir reste non mesuré',()=>{
 const invocation={mesure:true,aRefaire:false,verdict:'garder',bannieres:[{serie:'Kingdom',verdict:'passer'}]};
 assert.equal(coachDockModel({invocation}).tirage.banners[0].series,'Kingdom');
 assert.equal(coachDockModel({invocation:{...invocation,aRefaire:true}}).tirage.state,'not-measured');
 assert.equal(coachDockModel().avenir.state,'not-measured');
});

test('Le dock local est branché au panneau livré, sans inscription Tampermonkey ni requête au jeu',async()=>{
 const {readFileSync}=await import('node:fs');
 const text=p=>readFileSync(new URL(p,import.meta.url),'utf8');
 const source=text('../src/coach-dock-local.js');
 assert.match(text('../src/dashboard.html'),/reportsOf:\(\)=>\(\{owned:personalCampaignReport,global:globalCampaignReport\}\)/);
 assert.match(source,/tools.append\(launch\);document.body.append\(dock\)/);
 assert.match(source,/v2LocalCoachOpen/);
 assert.doesNotMatch(source,/GM_xmlhttpRequest|kitsu\.games|\.click\(/);
 assert.match(text('../src/prepare.cjs'),/\/\*__LOCAL_COACH__\*\//);
 assert.match(text('../tools/check-panel.cjs'),/coach:startsClosed&&opens&&plan&&dock.hidden/);
 const panel=text('../../moteur/panneau/index.html').split('<!--v2-start-->')[1];
 assert.ok(panel?.includes('function mountCoachDock'));
 assert.doesNotThrow(()=>new Function(panel.split('<script>')[1].split('</script>')[0]));
});
