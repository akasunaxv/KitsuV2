// Mount only in the packaged local panel. No userscript, game requests or game actions.
function mountCoachDock({el,button,tools,navigate,api,coachDockModel,stateOf,reportsOf}) {
 const tabs=[['combat','Combat'],['equipe','Équipe'],['plan','Plan'],['roadmap','Roadmap'],['tirage','Tirage'],['avenir','Avenir'],['sante','Santé']];
 const dock=el('section','');dock.id='v2LocalCoach';dock.hidden=true;dock.setAttribute('aria-label','Coach KitsuV2 local');
 const header=el('div','localCoachHead'),title=el('strong','','KitsuV2 · Coach local');
 const close=button('×',()=>setOpen(false),'ghost');close.setAttribute('aria-label','Fermer le Coach');
 header.append(title,close);
 const toolbar=el('div','localCoachTabs');toolbar.setAttribute('aria-label','Onglets du Coach');
 const selectors=el('div','localCoachControls'),rosterSelect=el('select',''),worldSelect=el('select','');
 rosterSelect.setAttribute('aria-label','Périmètre du Coach');worldSelect.setAttribute('aria-label','Monde du Coach');
 rosterSelect.add(new Option('Ma collection','owned'));rosterSelect.add(new Option('Global','global'));
 selectors.append(rosterSelect,worldSelect);
 const body=el('div','localCoachBody');body.id='v2LocalCoachBody';
 const launch=button('Coach',()=>setOpen(dock.hidden),'ghost');launch.id='v2LocalCoachOpen';
 launch.setAttribute('aria-controls',dock.id);launch.setAttribute('aria-expanded','false');
 const buttons=new Map();let active='sante',invocation=null,fetching=false,lastFetch=0,lastSignature='';
 for (const [id,label] of tabs){
  const b=button(label,()=>{active=id;render(true);if(id==='tirage')loadInvocation();},'ghost');
  b.dataset.coachTab=id;buttons.set(id,b);toolbar.append(b);
 }
 dock.append(header,toolbar,selectors,body);tools.append(launch);document.body.append(dock);
 function setOpen(open){
  dock.hidden=!open;launch.setAttribute('aria-expanded',String(open));
  if(open){render(true);buttons.get(active)?.focus();if(active==='tirage')loadInvocation();}
 }
 document.addEventListener('keydown',e=>{
  if(e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.repeat&&String(e.key).toLowerCase()==='k'){
   if(e.target?.matches?.('input,textarea,select,[contenteditable=true]'))return;
   e.preventDefault();setOpen(dock.hidden);
  }else if(e.key==='Escape'&&!dock.hidden&&dock.contains(document.activeElement)){setOpen(false);launch.focus();}
 });
 rosterSelect.onchange=()=>{worldSelect.replaceChildren();render(true);};worldSelect.onchange=()=>render(true);
 const row=(label,value,cls='')=>{const out=el('div','localCoachRow');out.append(el('span','',label),el('strong',cls,value));return out;};
 const note=text=>body.append(el('p','muted',text));
 const go=(label,page)=>body.append(button(label,()=>{setOpen(false);navigate(page)},'ghost'));
 const count=n=>Number(n).toLocaleString('fr-FR');
 const reasons={absent:'Aucun rapport calculé pour ce périmètre.', 'wrong-roster':'Le rapport ne correspond pas au périmètre sélectionné.', 'stale-engine':'Ce rapport correspond à un ancien moteur.', 'stale-collection':'Ce rapport ne correspond plus à la collection synchronisée.', 'world-or-team-missing':'Aucun trio enregistré pour ce monde.'};
 const stamp=t=>Number.isFinite(t)&&t>0?new Date(t).toLocaleString('fr-FR'):'Non synchronisée';
 async function loadInvocation(){
  if(fetching||Date.now()-lastFetch<30000)return;
  fetching=true;lastFetch=Date.now();
  try{const p=await api('/api/plan');invocation=p?.invocation?{...p.invocation,verdict:p.invocation.gemmes?.txt??p.invocation.gemmes?.verdict}:null;}
  catch{invocation=null;}
  finally{fetching=false;if(!dock.hidden&&active==='tirage')render(true);}
 }
 function render(force=false){
  if(dock.hidden)return;
  const state=stateOf();
  const roster=rosterSelect.value==='global'?'global':'owned',reports=reportsOf();
  const profile=state?.sauvegarde?.profil??null,engine=state?.moteur??null;
  const next=JSON.stringify([active,roster,worldSelect.value,reports.owned?.date,reports.global?.date,profile,engine,state?.sauvegarde?.t,state?.script?.relais?.v,state?.script?.vu?.v,state?.appVersion,invocation?.date]);
  if(!force&&next===lastSignature)return;lastSignature=next;
  const m=coachDockModel({reports,roster,worldId:worldSelect.value||null,engineVersion:engine,collectionProfile:profile,relayConnected:!!(state?.script?.relais||state?.script?.vu),coachReady:!!state?.script?.vu,appVersion:state?.appVersion??null,collectionUpdatedAt:state?.sauvegarde?.t??null,invocation});
  const ids=m.plan.worlds.map(w=>w.id).join('|');
  if(worldSelect.dataset.ids!==ids){
   const old=worldSelect.value;worldSelect.replaceChildren();for(const w of m.plan.worlds)worldSelect.add(new Option(w.name,w.id));
   worldSelect.dataset.ids=ids;if(m.plan.worlds.some(w=>w.id===old))worldSelect.value=old;
  }
  selectors.hidden=!['equipe','plan','roadmap'].includes(active);worldSelect.hidden=active!=='equipe'||!worldSelect.options.length;
  for(const [id,b] of buttons)b.setAttribute('aria-pressed',String(id===active));
  body.replaceChildren(el('h3','',tabs.find(a=>a[0]===active)[1]));
  if(active==='combat'){
   note('Le conseil en combat direct exige une intégration côté jeu. Ici tu peux consulter les trios simulés et les étapes à corriger.');go('Ouvrir la Campagne','campaign');return;
  }
  if(active==='equipe'){
   if(m.equipe.state!=='ready'){note(reasons[m.equipe.state]||'Aucun trio à afficher.');return;}
   for(const c of m.equipe.cards){
    const group=el('div','localCoachCard');group.append(row(c.name,[c.rarity,c.level!=null?'niv. '+c.level:null].filter(Boolean).join(' · '),'localCoachGood'));
    for(const g of c.modules)group.append(row(g.name,[g.grade,g.level!=null?'+'+g.level:null].filter(Boolean).join(' · ')));
    body.append(group);
   }
   return;
  }
  if(active==='plan'||active==='roadmap'){
   if(m.plan.state!=='ready'){note(reasons[m.plan.state]||'Aucun rapport.');go('Ouvrir la Campagne','campaign');return;}
   if(active==='plan'){
    const c=m.plan.coverage;body.append(row('Combats au seuil de 90 %',count(c.safe)+' / '+count(c.total),'localCoachGood'));
    note(m.plan.attemptsPerFight+' essais par combat · simulations, pas des victoires en jeu.');
    for(const w of m.plan.worlds)body.append(row(w.name,count(w.safe)+' / '+count(w.total)));
   }else{
    if(!m.roadmap.priority.length)note('Tous les combats du rapport atteignent le seuil.');
    for(const w of m.roadmap.priority.slice(0,5))body.append(row(w.name,count(w.missed)+' sous 90 %','localCoachWarn'));
    if(m.roadmap.cauchemarExtreme.length){
     note('Cauchemar extrême · sans spécialiste confirmé');
     for(const f of m.roadmap.cauchemarExtreme.slice(0,5))body.append(row(f.title||(f.stage!=null?'Étape '+(f.stage+1):f.world),f.stars+'/'+f.attempts+' à 3★','localCoachWarn'));
    }
   }
   go('Ouvrir les résultats','campaign');return;
  }
  if(active==='tirage'){
   if(m.tirage.state!=='ready')note('Aucune mesure de bannière à jour.');
   else{if(m.tirage.verdict)note(m.tirage.verdict);for(const b of m.tirage.banners.slice(0,6))body.append(row(b.series||'Bannière',b.verdict||'Mesurée'));}
   return;
  }
  if(active==='avenir'){
   note('Pas de prévision validée à afficher. Les simulations Campagne restent consultables dans Plan.');go('Ouvrir Kitsu Brain','brain');return;
  }
  body.append(row('Application',m.sante.appVersion||'Version inconnue'),row('Moteur',m.sante.engineVersion||'En attente'),
   row('Collection',stamp(m.sante.collectionUpdatedAt)),row('Relais Tampermonkey',m.sante.relayConnected?'Connecté':'Non détecté',m.sante.relayConnected?'localCoachGood':'localCoachWarn'),
   row('Coach en jeu',m.sante.coachReady?'Signal prêt reçu':'Non détecté',m.sante.coachReady?'localCoachGood':'localCoachWarn'));
  go('Synchronisation','sync');
 }
 setInterval(()=>render(),1500);
}
