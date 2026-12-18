/* global el, button, api */
/* Injected inside existing dashboard IIFE; uses its local authenticated API. */
const brainHost=document.getElementById('p-brainv2');
if(brainHost){
 const section=el('div','card kbShell');
 const intro=el('div','kbIntro');intro.append(el('h2','','Kitsu Brain'),el('p','muted','Mémoire stratégique · catalogue natif · preuves et hypothèses séparées'));
 const state=el('p','muted','Chargement du catalogue natif…');
 const actions=el('div','kvLine kbControls');
 const scope=el('select','');for(const [v,t] of [['owned','Ma collection'],['global','Collection globale']])scope.add(new Option(t,v));
 const search=el('input','');search.type='search';search.placeholder='Rechercher une carte, un passif, un module…';search.setAttribute('aria-label','Rechercher dans Kitsu Brain');
 const filter=el('select','');for(const [v,t] of [['all','Tous les nœuds'],['card','Cartes'],['ability','Compétences / passifs'],['collective','Collectifs'],['module','Modules'],['series','Franchises']])filter.add(new Option(t,v));
 const reload=button('Actualiser',()=>load(false),'ghost'),overview=button('Vue globale',()=>{focus='';search.value='';filter.value='all';load(true)},'ghost');
 actions.append(scope,search,filter,reload,overview);
 const stats=el('div','kvNumbers'),legend=el('div','kbLegend');
 const palette={card:'#ff3155',ability:'#be93ff',collective:'#ffd078',module:'#78d6cb',series:'#a3a8b9'};
 const labels={card:'Carte',ability:'Compétence / passif',collective:'Collectif',module:'Module',series:'Franchise'};
 for(const [k,v] of Object.entries(labels)){const mark=el('span','');const dot=el('i','');dot.style.background=palette[k];mark.append(dot,document.createTextNode(v));legend.append(mark);}
 const layout=el('div','kbLayout'),graphBox=el('div','kbGraph'),detail=el('aside','kbDetail'),results=el('div','kbResults');
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 1000 680');svg.setAttribute('role','group');svg.setAttribute('aria-label','Graphe des connaissances Kitsu Brain');
 const world=document.createElementNS(ns,'g');svg.append(world);
 const toolbar=el('div','kbZoom');
 let zoom=1,tx=0,ty=0;
 const transform=()=>world.setAttribute('transform','translate('+tx+' '+ty+') scale('+zoom+')');
 const scale=(factor,x=500,y=340)=>{const next=Math.max(.4,Math.min(5,zoom*factor));tx=x-(x-tx)*next/zoom;ty=y-(y-ty)*next/zoom;zoom=next;transform()};
 toolbar.append(button('−',()=>scale(.8),'ghost'),button('+',()=>scale(1.25),'ghost'),button('Centrer',()=>{zoom=1;tx=ty=0;transform()},'ghost'));
 graphBox.append(toolbar,svg);layout.append(graphBox,detail);
 const motorPanel=el('details','kvMore');motorPanel.open=true;const mechanicsPanel=el('details','kvMore');
 const assistantPanel=el('div','kvMore'),conversation=el('div',''),askInput=el('input','');askInput.placeholder='Demande à Kitsu Brain…';askInput.setAttribute('aria-label','Question à Kitsu Brain');
 const askRow=el('div','kvLine kbControls'),askButton=button('Demander',()=>askBrain(),'ghost');
 askRow.append(askInput,askButton);assistantPanel.append(el('h3','','JARVIS · assistant local'),el('small','muted','Consultation du catalogue et des preuves, sans modèle génératif ni accès externe.'),askRow,conversation);
 const capturePanel=el('details','kvMore');capturePanel.open=true;
 const patchPanel=el('div','kvMore'),diagnosticPanel=el('details','kvMore'),diagOutput=el('div','');
 const diagButton=button('Lancer un diagnostic natif',()=>runDiagnostic(),'ghost');
 diagnosticPanel.append(el('summary','','Laboratoire · tests contrôlés'),el('p','muted','Campagne personnelle · jusqu’à 256 simulations locales. Aucun combat réel, aucun achat.'),diagButton,diagOutput);
 section.append(intro,state,assistantPanel,actions,stats,patchPanel,capturePanel,motorPanel,mechanicsPanel,diagnosticPanel,legend,layout,results);brainHost.append(section);
 let asking=false,diagnosing=false;
 askInput.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();askBrain()}});
 async function askBrain(){
  const q=askInput.value.trim();if(!q||asking)return;asking=true;askButton.disabled=true;
  const askedScope=scope.value;
  conversation.replaceChildren(el('p','muted',q),el('p','muted','Consultation des connaissances…'));
  try{
   const d=await api('/api/brain?'+new URLSearchParams({roster:askedScope,ask:q}));
   if(scope.value!==askedScope)return;
   conversation.replaceChildren(el('p','muted',q),el('p','',d.assistant?.answer||'Réponse indisponible.'));
   for(const link of d.assistant?.links||[])conversation.append(button(link.name,()=>selectNode(link.key),'ghost'));
  }catch(e){if(scope.value===askedScope)conversation.replaceChildren(el('p','muted','Assistant indisponible : '+e.message))}
  finally{asking=false;askButton.disabled=false}
 }
 function renderDiagnostic(d){
  if(diagnosing)return;
  diagButton.disabled=scope.value!=='owned';
  diagOutput.replaceChildren();
  if(!d){diagOutput.append(el('p','muted','Aucun diagnostic compatible avec le patch et la collection active.'));return}
  const r=d.result;diagOutput.append(el('p','muted',r.samples+' simulations natives · exploratoires, non certifiées'));
  if(!r.results.length)diagOutput.append(el('p','muted','Aucune variation équipée légale à isoler.'));
  for(const x of r.results){
   const item=el('div','kvMore');item.append(el('b','',x.kind==='module'?'Module retiré':'Collectif retiré'),el('p','',String(x.subject?.module||x.subject?.link||'')+' · '+x.pairs+' paires · variation '+(x.delta*100).toFixed(1)+' points de réussite'),el('small','muted','Comparaison locale, pas une recommandation.'));diagOutput.append(item);
  }
  if(r.interaction)diagOutput.append(el('p','', 'Interaction mesurée localement : '+(r.interaction.interaction*100).toFixed(1)+' points · '+r.interaction.simulations+' conditions simulées (avec reprises internes).'));
 }
 async function runDiagnostic(){
  if(diagnosing||scope.value!=='owned')return;diagnosing=true;diagButton.disabled=true;
  diagOutput.replaceChildren(el('p','muted','Calcul natif local en cours…'));
  try{const d=await api('/api/brain/diagnostic',{method:'POST',body:JSON.stringify({})});diagnosing=false;renderDiagnostic(d);}
  catch(e){diagnosing=false;diagOutput.replaceChildren(el('p','muted',e.message));}
  finally{diagnosing=false;diagButton.disabled=scope.value!=='owned'}
 }
 function renderPatch(d){
  patchPanel.replaceChildren(el('h3','','Veille des patchs'));
  const p=d.patchChange;
  patchPanel.append(el('p','muted',!p||p.patch!==d.patch?'Aucune référence globale pour ce patch.':p.state==='first'?'Première référence du catalogue enregistrée.':'Patch '+p.previous+' → '+p.patch+' · '+p.added+' ajoutés, '+p.removed+' retirés, '+p.changed+' modifiés.'));
  if(p?.invalidates)patchPanel.append(el('p','','Les résultats antérieurs doivent être revérifiés.'));
  const a=d.nativeAudit;
  if(a?.status==='scanning')patchPanel.append(el('p','muted','Audit automatique des fichiers natifs en cours.'));
  else if(a?.status==='source-candidates-only')patchPanel.append(el('p','muted',a.assetsScanned+' fichiers natifs examinés · '+a.candidates+' indices de code · multiplicateur PvP non confirmé.'));
  else if(a?.status==='unavailable')patchPanel.append(el('p','muted','Audit natif indisponible : '+(a.reason||'cause inconnue')));
  if(d.quarantinedObservations)patchPanel.append(el('p','muted',d.quarantinedObservations+' observations contradictoires isolées.'));
 }
 let focus='',request=0,timer=null,drag=null,dragged=false,shown=false;
 const point=e=>{const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const matrix=svg.getScreenCTM();return matrix?p.matrixTransform(matrix.inverse()):p};
 svg.addEventListener('wheel',e=>{e.preventDefault();const p=point(e);scale(e.deltaY<0?1.12:.89,p.x,p.y)},{passive:false});
 svg.addEventListener('pointerdown',e=>{if(e.button!==0)return;const p=point(e);drag={x:p.x,y:p.y,tx,ty};dragged=false});
 svg.addEventListener('pointermove',e=>{if(!drag)return;const p=point(e);if(Math.hypot(p.x-drag.x,p.y-drag.y)>4)dragged=true;if(dragged){tx=drag.tx+p.x-drag.x;ty=drag.ty+p.y-drag.y;transform()}});
 window.addEventListener('pointerup',()=>{drag=null});
 function selectNode(key){focus=key;load(true)}
 function make(tag,attrs){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n}
 function renderGraph(view){
  world.replaceChildren();zoom=1;tx=ty=0;transform();
  const nodes=view.nodes||[],positions=new Map(),center=view.details?.key;
  const groups=new Map();
  for(const n of nodes){if(n.key===center){positions.set(n.key,[500,340]);continue;}const list=groups.get(n.kind)||[];list.push(n);groups.set(n.kind,list)}
  let ordinal=0;const total=Math.max(1,nodes.length-(center?1:0));
  for(const list of groups.values())for(const n of list){const a=ordinal*2.399963229728653;const r=Math.sqrt((ordinal+.8)/total);positions.set(n.key,[500+440*r*Math.cos(a),340+285*r*Math.sin(a)]);ordinal++}
  for(const e of view.edges||[]){const a=positions.get(e.from),b=positions.get(e.to);if(!a||!b)continue;const line=make('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:e.source==='owned-configuration'?'#78d6cb':'#71525e','stroke-opacity':center&&(e.from===center||e.to===center)?.85:.25,'stroke-width':center&&(e.from===center||e.to===center)?1.6:.8});world.append(line)}
  for(const n of nodes){const p=positions.get(n.key),active=n.key===center,r=active?12:Math.min(8,3.8+Math.log2(1+n.degree));const g=make('g',{transform:'translate('+p.join(' ')+')',tabindex:'0',role:'button','aria-label':n.name,'class':'kbNode'});
   const title=make('title',{});title.textContent=n.name+' · '+labels[n.kind];g.append(title,make('circle',{r,fill:palette[n.kind]||'#fff',stroke:active?'#fff':'#170c13','stroke-width':active?2:1}));
   if(active||nodes.length<=32){const t=make('text',{x:r+4,y:3,fill:'#fff6f6','font-size':active?13:10});t.textContent=String(n.name).slice(0,30);g.append(t)}
   g.addEventListener('click',()=>{if(!dragged)selectNode(n.key)});g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectNode(n.key)}});world.append(g)}
 }
 function renderDetails(view){
  detail.replaceChildren();const n=view.details;
  if(!n){detail.append(el('h3','','Explorer le cerveau'),el('p','muted','Clique sur un nœud ou recherche son nom. Les liens représentent des déclarations natives ou une configuration, pas une preuve d’efficacité.'));return}
  detail.append(el('h3','',n.name),el('p','muted',labels[n.kind]+(n.rarity?' · '+n.rarity:'')+' · '+n.degree+' connexions'));
  if(n.description)detail.append(el('p','',n.description));
  if(n.level!=null)detail.append(el('p','','Niveau '+n.level+' · '+(n.stars??0)+' étoiles'));
  if(n.stats)for(const [k,v] of Object.entries(n.stats))detail.append(el('p','',k+' : '+v));
  for(const a of n.abilities||[]){detail.append(el('b','',a.name),el('p','muted',a.description||'Description native indisponible'))}
  for(const m of n.modules||[])detail.append(el('p','','Module équipé · '+m.name+' +'+(m.level??'?')));
  for(const c of n.collectives||[])detail.append(el('p','','Collectif déclaré · '+c.name+' · '+(c.pct??'?')+' %'));
  if(n.connections?.length){detail.append(el('h4','','Connexions'));for(const c of n.connections){const b=button((c.label||c.key)+' · '+c.type,()=>selectNode(c.key),'ghost');b.title=c.source||'';detail.append(b)}}
 }
 function renderCapture(data){
  capturePanel.hidden=!data.capture;
  capturePanel.replaceChildren(el('summary','','Coach · combats réels'));
  const r=data.capture;if(!r)return;
  const grid=el('div','kvNumbers');
  for(const [label,value] of [['Combats capturés',r.records],['PvP',r.pvp],['PvE',r.pve],['Instantanés initiaux',r.start],['Observations admissibles',data.journalEligible],['Contradictions',r.conflicting]]){
   const tile=el('div','');tile.append(el('strong','',String(value??0)),el('small','muted',label));grid.append(tile);
  }
  capturePanel.append(grid,el('p','muted','Patch actif uniquement. Admissible signifie configuration documentée et résultat serveur signalé, pas validation indépendante.'));
  const stats=data.journalStats;
  if(stats){
   capturePanel.append(el('p','muted','Captures incomplètes · '+stats.incomplete+'  |  Doublons · '+stats.duplicates+'  |  Lignes en conflit · '+stats.conflicts));
   if(stats.otherPatch)capturePanel.append(el('p','muted',stats.otherPatch+' captures hors du patch actif sont conservées à part.'));
   if(stats.incomplete)capturePanel.append(el('p','muted','Pour obtenir une capture complète, laisse le Coach ouvert du début du combat jusqu’au résultat serveur.'));
  }
  if(!r.records)capturePanel.append(el('p','muted','Aucun combat capturé sur ce patch. Le Coach enregistre automatiquement pendant le jeu.'));
  for(const p of r.hpDiagnostic?.patches||[]){
   const median=p.pvpToObservedPve?.median;
   capturePanel.append(el('h4','','PV · '+p.gameVersion),el('p','muted',p.eligiblePvp+' PvP et '+p.eligiblePve+' PvE admissibles pour le diagnostic · '+p.pairedMatches+' paires comparables'));
   if(Number.isFinite(median))capturePanel.append(el('p','','Ratio médian PvP/PvE observé : '+median.toFixed(3)));
  }
  const exportState=el('small','muted','');
  capturePanel.append(el('p','muted','Multiplicateur natif non confirmé. Les bonus et configurations adverses peuvent modifier les PV.'),
   button('Exporter le diagnostic PV',()=>{
    try{
     const report={schema:1,kind:'kitsu-hp-diagnostic',patch:data.patch,records:r.records,pve:r.pve,pvp:r.pvp,start:r.start,hpDiagnostic:r.hpDiagnostic};
     const blob=new Blob([JSON.stringify(report,null,2)],{type:'application/json'});
     const url=URL.createObjectURL(blob),a=el('a','');a.href=url;a.download='KitsuV2-diagnostic-PV.json';
     document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
     exportState.textContent='Export local demandé. Aucun envoi automatique.';
    }catch{exportState.textContent='Export indisponible. Le journal reste enregistré localement.'}
   },'ghost'),exportState);

 }
 function renderMotors(plan){
  motorPanel.replaceChildren(el('summary','','Centre de décision · état des moteurs'));
  if(!plan)return;
  const labels={arena:'Arène',campaign:'Campagne',tower:'Tour',raid:'Raids'};
  const states={missing:'À calculer',legacy:'Ancien rapport',stale:'À actualiser',mismatch:'Incompatible',unverified:'À valider'};
  const grid=el('div','kvNumbers');
  for(const m of plan.motors||[]){const tile=el('div','');tile.append(el('b','',labels[m.mode]||m.mode),el('p','',states[m.state]||m.state),el('small','muted',m.reason));grid.append(tile)}
  motorPanel.append(grid,el('p','muted',plan.rankedObservations+' résultats PvP signalés sur ce patch · aucune certification automatique'));
  const next=plan.priorities?.[0];if(next)motorPanel.append(el('h3','','Priorité · '+next.label),el('p','muted',next.reason));
  motorPanel.append(el('small','muted','Les anciens résultats restent disponibles dans leurs pages. Brain ne les utilise pas pour apprendre ni pour conseiller une dépense.'));
 }
 function renderMechanics(data){
  mechanicsPanel.replaceChildren(el('summary','','Mécaniques · interactions à vérifier'));
  if(!data)return;
  const s=data.summary,p=data.plan;
  mechanicsPanel.append(el('p','muted',s.describedAbilities+' / '+s.abilities+' capacités décrites · '+s.describedModuleGrades+' / '+s.moduleGrades+' grades de modules décrits · '+s.collectives+' collectifs déclarés'),
   el('p','muted',p.total+' hypothèses de test recensées · exécution automatique désactivée'));
  const names={passive:'Passif / compétence',module:'Module',collective:'Collectif'};
  for(const t of p.tasks){const item=el('div','kvMore');item.append(el('b','',names[t.kind]+' · '+(t.card||t.module||t.description.slice(0,100))),el('p','muted',t.description.slice(0,500)),el('small','muted','À vérifier · aucun gain mesuré'));mechanicsPanel.append(item)}
 }
 function render(data){
  const v=data.view;state.textContent='Patch '+data.patch+' · '+(data.journalExcluded??0)+' captures écartées sur ce patch · apprentissage non activé';
  stats.replaceChildren();for(const [label,value] of [['Cartes',data.summary.cards],['Nœuds',v.totalNodes],['Connexions',v.totalEdges],['Faits natifs',data.facts],['Hypothèses',data.hypotheses],['Contradictions',data.contradictions]]){const box=el('div','');box.append(el('strong','',String(value??0)),el('small','muted',label));stats.append(box)}
  renderPatch(data);renderCapture(data);renderDiagnostic(data.diagnostic);renderMotors(data.motors);renderMechanics(data.mechanics);renderGraph(v);renderDetails(v);results.replaceChildren(el('p','muted',v.nodes.length+' nœuds affichés sur '+v.totalNodes+' · '+v.matching+' résultats de recherche · affichage limité pour la fluidité.'));
  if(search.value||filter.value!=='all')for(const n of v.matches)results.append(button(n.name+' · '+labels[n.kind],()=>selectNode(n.key),'ghost'));
 }
 async function load(reuse){const seq=++request;state.textContent='Chargement du cerveau…';try{const q=new URLSearchParams({roster:scope.value,query:search.value,kind:filter.value,focus,refresh:reuse?'0':'1'});const d=await api('/api/brain?'+q);if(seq===request)render(d)}catch(e){if(seq===request)state.textContent='Brain indisponible : '+e.message}}
 function searchNow(){focus='';clearTimeout(timer);timer=setTimeout(()=>load(true),250)}
 search.addEventListener('input',searchNow);filter.onchange=searchNow;scope.onchange=()=>{focus='';search.value='';conversation.replaceChildren();load(true)};
 function onRoute(){if(location.hash==='#brainv2'&&!shown){shown=true;load(false)}else if(location.hash!=='#brainv2'){shown=false;++request;clearTimeout(timer)}}
 window.addEventListener('hashchange',onRoute);setInterval(()=>{if(shown&&!diagnosing&&!asking&&!document.hidden)load(true)},60000);onRoute();
}
