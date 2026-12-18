import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
const read=path=>readFileSync(new URL('../ui/'+path,import.meta.url),'utf8');
const source=read('app.js');
function fixture(){
 const actions=[],timers=new Map();let sequence=0;
 const classes=new Set(['starting']),alert={textContent:''},panel={hidden:true,contentWindow:{}};
 const timer=fn=>{timers.set(++sequence,fn);return sequence};
 const context={window:{addEventListener(){}},originPanel:'http://127.0.0.1:47124',panel,panelReady:false,target:'accueil',save:{},localStorage:{getItem:()=>null},key:'test',api:{},
  document:{getElementById:()=>null,body:{classList:{contains:x=>classes.has(x),remove:x=>{classes.delete(x);actions.push('hide-splash')}}}},
  $:()=>alert,displayPanel(on){panel.hidden=!on;actions.push('show-panel')},sendPanel(){actions.push('send-panel')},error(msg){alert.textContent=msg},
  setTimeout:timer,clearTimeout:i=>timers.delete(i)};
 const functions=source.slice(source.indexOf('let startupNotice'),source.indexOf('let panelReady'));
 const listener=source.slice(source.indexOf('window.addEventListener("message", (e) => {'),source.indexOf('  if(msg==="campaign")'));
 const control=runInNewContext(functions+listener.replace('window.addEventListener("message", (e) => {','function receive(e){')+'}\n;({receive,startupFailed})',context);
 return {control,classes,actions,timers,panel,alert};
}
test('La page masque le panneau de secours au premier rendu',()=>{
 assert.match(read('index.html'),/<body class="starting">\s*<section id="startup"/);
 assert.match(read('style.css'),/body\.starting > main,\s*body\.starting > aside\s*\{ visibility: hidden; \}/);
 assert.match(read('style.css'),/body\.starting #startup \{[^}]*display: grid/);
});
test('Le panneau principal est affiché avant de retirer le chargement',()=>{
 const t=fixture();
 t.control.receive({origin:'http://127.0.0.1:9999',source:t.panel.contentWindow,data:'ready'});
 assert.equal(t.classes.has('starting'),true);
 t.control.receive({origin:'http://127.0.0.1:47124',source:t.panel.contentWindow,data:'ready'});
 assert.deepEqual(t.actions,['show-panel','hide-splash','send-panel']);
 assert.equal(t.classes.has('starting'),false);
 assert.equal(t.timers.size,0);
});
test('Un délai dépassé permet de récupérer, puis le vrai tableau efface son avertissement',()=>{
 const t=fixture();
 t.timers.values().next().value();
 assert.equal(t.panel.hidden,true);
 assert.equal(t.classes.has('starting'),false);
 assert.match(t.alert.textContent,/chargement continue/);
 t.control.receive({origin:'http://127.0.0.1:47124',source:t.panel.contentWindow,data:'ready'});
 assert.equal(t.panel.hidden,false);
 assert.equal(t.alert.textContent,'');
});


test('Le secours révèle le diagnostic même si app.js ne démarre jamais', () => {
 const warning = { hidden: true };
 const classes = new Set(['starting']);
 let run;
 const html = read('index.html');
 assert.match(html, /<script src="startup-watchdog.js"><\/script>\s*<script src="app.js"/);
 runInNewContext(read('startup-watchdog.js'), {
  setTimeout(fn, ms) { assert.equal(ms, 8000); run = fn; },
  document: {
   body: { classList: { contains: cls => classes.has(cls), remove: cls => classes.delete(cls) } },
   getElementById(id) { assert.equal(id, 'startup-warning'); return warning; },
  },
 });
 assert.equal(warning.hidden, true);
 run();
 assert.equal(classes.has('starting'), false);
 assert.equal(warning.hidden, false);
});
