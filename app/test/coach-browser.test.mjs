import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import coachBrowser from '../src/coach-browser.cjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('Le navigateur et son worker embarquent exactement le moteur auto partagé',()=>{
 const script=coachBrowser(read('../../coach.user.js'),read('../src/search.mjs'),read('../src/coach-engine.mjs'));
 assert.doesNotThrow(()=>new Function(script));
 assert.ok(script.includes('function autoV2('));
 assert.ok(script.includes('nativeLive(d.live.st,d.live.key,d.live.arena)'));
 assert.ok(script.includes('nativeSpec(t,S)'));
 assert.ok(script.includes('source: \'kitsuv2-auto\''));
});

test('Le générateur accepte aussi les sources Windows CRLF',()=>{
 const win=p=>read(p).replaceAll('\r\n','\n').replaceAll('\n','\r\n');
 const script=coachBrowser(win('../../coach.user.js'),win('../src/search.mjs'),win('../src/coach-engine.mjs'));
 assert.doesNotThrow(()=>new Function(script));
 assert.ok(script.includes('nativeLive(d.live.st,d.live.key,d.live.arena)'));
});

test('Le Coach journalise les combats PvE/PvP sans actions de jeu ni capture réseau brute',()=>{
 const source=read('../../coach.user.js');
 assert.ok(source.includes("battles: 'kitsu_ai_battle_journal_pending'"));
 assert.ok(source.includes('beginBattleJournal(T)'));
 assert.ok(source.includes('finishBattleJournal(T)'));
 assert.ok(source.includes('battleHpOutside('));
 assert.ok(source.includes('battleHpOutsideTeam('));
 assert.ok(source.includes("const startSource=rawUnit||(captureQuality==='start'?unit:null)"));
 assert.ok(source.includes("hpMaxAtStart:captureQuality==='start'?hpMaxAtStart:null"));
 assert.ok(source.includes('hpMaxAtCapture,hpAtCapture:hp'));
 assert.ok(source.includes('atkAtStart:finiteValue(startSource?.atk)'));
 assert.ok(source.includes('G.withLk(unit'));
 assert.ok(source.includes('G.gearUp(unit,modules)'));
 assert.ok(source.includes('G.applyBonuses(team,[])'));
 assert.ok(source.includes('battleRecords:battleBatch'));
 assert.ok(source.includes("localAsk('/jeu',{battleRecords:batch}"));
 assert.ok(source.includes("G.activeLinks(ids)"));
 assert.ok(source.includes('S.gear.eq[id]'));
 assert.ok(source.includes('T.officialOutcome'));
 assert.ok(!source.includes('window.location.href ='));
 const journal=source.slice(source.indexOf('let curLog = null;'),source.indexOf('const observedFightId'));
 assert.doesNotMatch(journal, /\.click\s*\(|fetch\s*\(|GM_xmlhttpRequest|kitsu_token|Authorization/);
 assert.ok(journal.includes("localAsk('/jeu'"));
 assert.ok(journal.includes('sent=new Map(batch.map(x=>[x.id,JSON.stringify(x)]))'));
 assert.ok(journal.includes('JSON.stringify(x)!==sent.get(x.id)'));
 assert.ok(source.includes('sentBattleRecords=new Map(battleBatch.map(x=>[x.id,JSON.stringify(x)]))'));
 assert.ok(source.includes('description:battleDescription(def?.pdesc||def?.desc||def?.description,null)'));
 assert.ok(source.includes('p.r??p.rank??null'));
 assert.ok(source.includes('selectedCards.length?selectedCards:(Array.isArray(link.ids)'));
 assert.ok(source.includes('collectiveRows.filter(x=>x.selected&&x.cardIds?.includes(cardId)).map(x=>x.id)'));
});

test('Coach startup no longer depends on the app resource timing buffer or abandons a slow page',()=>{
 const source=read('../../coach.user.js');
 const expression=source.match(/const ready = \(\) => ([^;]+);/)[1];
 const ready=new Function('document','window','return '+expression);
 assert.equal(ready({head:{},body:null},{BattleCore:{},CHAR_BY_ID:{}}),false);
 assert.equal(ready({head:{},body:{}},{BattleCore:{},CHAR_BY_ID:{}}),true);
 assert.equal(ready({head:{},body:{}},{BattleCore:{}}),false);
 assert.ok(source.includes('setTimeout(checkReady,tries<240?500:5000)'));
 assert.ok(source.includes('document.querySelectorAll(\'script[type="module"][src], link[rel="modulepreload"][href]\')'));
});
test('Coach dock is created before module load and survives a detached DOM',()=>{
 const source=read('../../coach.user.js');
 const start=source.slice(source.indexOf('async start() {'),source.indexOf('const tw = lsGet'));
 assert.ok(start.indexOf('this.dock()')>=0&&start.indexOf('this.dock()')<start.indexOf('await loadModules()'));
 assert.ok(start.includes('attempt<12'));
 assert.ok(source.includes("stage:'modules-unavailable'"));
 assert.ok(source.includes("if(!d.isConnected && document.body && !document.getElementById('kitsuDock'))document.body.appendChild(d)"));
 const script=coachBrowser(source,read('../src/search.mjs'),read('../src/coach-engine.mjs'));
 assert.doesNotThrow(()=>new Function(script));
});

test('Un relais actif ne se déclare pas Coach prêt si les conseils ne démarrent pas', async()=>{
 const {parseHTML}=await import('linkedom');
 const {document}=parseHTML('<html><body></body></html>');
 const source=read('../../coach.user.js');
 const start=source.indexOf('  // Diagnostic dans le bac à sable');
 const end=source.indexOf('  // Fin du relais KitsuV2.',start);
 assert.ok(start>=0&&end>start);
 let result={ok:true,data:{ok:true}}, ping;
 const heartbeat=new Function('document','requestLocal','setTimeout','setInterval',source.slice(start,end)+'\nreturn heartbeat;')(
  document,(q,done)=>{ping=q.path;done(result)},()=>{},()=>{});
 heartbeat();
 const id='kitsuCoachRelayStatus';
 assert.equal(ping,'/ping?relay=5.74.11');
 const dock=document.getElementById(id), links=dock.querySelector('nav');
 assert.equal(dock.style.position,'fixed');assert.equal(dock.style.left,'16px');assert.equal(dock.style.top,'78px');
 assert.ok(dock.hasAttribute('open'));
 assert.match(dock.textContent,/Conseils dans le jeu indisponibles/);
 assert.deepEqual([...links.querySelectorAll('a')].map(a=>a.href),['accueil','campagne','synchrov2'].map(route=>'http://127.0.0.1:47123/#'+route));
 assert.match(read('../src/dashboard.html'),/sync:'synchrov2'/);
 assert.equal(links.style.display,'flex');
 dock.removeAttribute('open');result={ok:true,data:{ok:true,busy:true}};heartbeat();
 assert.equal(dock.hasAttribute('open'),false);
 assert.match(dock.textContent,/moteur occupé/);
 result={ok:false};heartbeat();
 assert.match(dock.textContent,/PC non joignable/);
 assert.equal(links.style.display,'none');
 document.documentElement.setAttribute('data-kitsu-coach-ready','1');heartbeat();
 assert.equal(ping,'/ping?v=5.74.11');
 assert.equal(document.getElementById(id),null);
});
