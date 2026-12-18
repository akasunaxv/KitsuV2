function mountBrowserDock({version, port, gmRequest, gmGet, gmSet, gmMenu}) {
  if (location.origin !== 'https://kitsu.games' || window.top !== window || !document.body || document.getElementById('kv2-sandbox-dock')) return;

  const VERSION = version, LOCAL = 'http://127.0.0.1:' + port;
function scanCollectionPreview(doc) {
  const view=doc.querySelector('#view-collection');
  if(!view||view.closest('[hidden],[aria-hidden="true"]'))return [];
  const selected=view.querySelectorAll('#collModes [data-cv-filter][aria-pressed="true"]');
  if(selected.length!==1||selected[0].getAttribute('data-cv-filter')!=='mine')return [];
  const grid=view.querySelector('#collGrid');
  if(!grid||grid.closest('[hidden],[aria-hidden="true"]'))return [];
  const cards=new Map();
  for(const node of grid.querySelectorAll('.card.collector-card[data-id]')){
    if(node.closest('[hidden],[aria-hidden="true"]')||node.classList.contains('missing'))continue;
    const id=node.getAttribute('data-id'),rar=node.querySelector('.card-rar')?.textContent.trim();
    if(!/^\d{1,12}$/.test(id)||!['MR','LR-X','LR'].includes(rar))continue;
    const l=node.querySelector('.card-lv')?.textContent.trim().match(/^Lv\s*(\d{1,3})$/i);
    const st=Array.from(node.querySelector('.card-stars')?.classList||[]).map(x=>x.match(/^st-([0-7])$/)).find(Boolean);
    cards.set(id,{id,rarete:rar,niveau:l&&+l[1]>=1&&+l[1]<=100?+l[1]:null,etoiles:st?+st[1]:null});
  }
  return [...cards.values()].sort((a,b)=>a.id.localeCompare(b.id));
}

  const liveReady = () => document.documentElement.getAttribute('data-kitsu-coach-ready') === '1';
  const names = [null,'Équipe','Plan','Roadmap','Tirage','Avenir','Santé'];
  const session = {tab:6, pc:null, plan:null, world:0, readAt:0, request:null, error:null};
  const getPref = (key, fallback) => { try { return gmGet(key, fallback); } catch { return fallback; } };
  const setPref = (key, value) => { try { gmSet(key, value); } catch {} };
  const array = value => Array.isArray(value) ? value : [];
  const number = value => Number.isFinite(value) ? value.toLocaleString('fr-FR') : '—';
  const date = value => { const d = value ? new Date(value) : null; return d && Number.isFinite(d.getTime()) ? d.toLocaleString('fr-FR') : '—'; };
  const get = path => new Promise(resolve => {
    if (path !== '/plan?dock=1' && path !== '/ping?relay=' + VERSION) return resolve(null);
    const fail = () => resolve(null);
    try {
      gmRequest({
        method:'GET', url:LOCAL+path, anonymous:true, redirect:'error', timeout:4500,
        headers:{'X-Kitsu-Script':'1','Accept':'application/json'},
        onload:r => {
          if (r.status !== 200 || (r.finalUrl && r.finalUrl !== LOCAL+path) || r.responseText.length > 2000000) return fail();
          try { resolve(JSON.parse(r.responseText)); } catch { fail(); }
        }, onerror:fail, ontimeout:fail, onabort:fail
      });
    } catch { fail(); }
  });

  const el = (tag, cls, value) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (value != null) n.textContent = String(value).slice(0, 360);
    return n;
  };
  const button = (label, fn, cls) => { const b=el('button',cls,label); b.type='button'; b.onclick=fn; return b; };
  const host=el('aside'); host.id='kv2-sandbox-dock'; host.setAttribute('aria-label','Coach KitsuV2');
  Object.assign(host.style,{position:'fixed',zIndex:'10000',width:'min(365px, calc(100vw - 20px))'});
  const root=host.attachShadow({mode:'closed'});
  const css=el('style'); css.textContent=`
    :host{font:12px/1.45 system-ui,sans-serif;color:#f8edf1}
    *,*::before,*::after{box-sizing:border-box}
    [hidden]{display:none!important}
    .dock{background:#120d14;border:1px solid #402735;border-left:3px solid #ff3155;border-radius:9px;overflow:hidden;box-shadow:0 12px 32px #000a}
    header{background:#20151e;padding:5px 8px;display:flex;align-items:center;gap:7px;cursor:grab;touch-action:none;user-select:none;min-height:32px}
    .fox{width:17px;height:17px;color:#ff3155;flex:none}.brand{font-weight:900;letter-spacing:.13em}.brand em{color:#ff3155;font-style:normal}
    .context{color:#d2bfca;letter-spacing:.07em;font-size:10px;text-transform:uppercase;flex:1}
    .pc{font-size:11px;white-space:nowrap;color:#c7b5c1}.good{color:#70edae}.warn{color:#ffd457}
    .summary,nav{padding:5px 8px;border-block-start:1px solid #352630}
    .summary{font-size:11px;min-height:26px}
    nav{display:flex;flex-wrap:wrap;gap:1px;padding-block:0}
    button,a{font:inherit;color:#ffe8ee;cursor:pointer;background:#281a24;border:1px solid #4d3040;border-radius:5px;padding:4px 7px;text-decoration:none}
    button:hover,a:hover{background:#422334}
    button:focus-visible,a:focus-visible{outline:2px solid #ff9aa9;outline-offset:1px}
    nav button{border:0;border-bottom:2px solid transparent;border-radius:0;background:transparent;color:#c9b8c2;padding:6px 5px}
    .world{max-width:100%;margin:4px 0;color:#ffe8ee;background:#281a24;border:1px solid #4d3040;border-radius:5px;padding:4px 7px;font:inherit}
    nav button[aria-pressed=true]{color:white;border-color:#ff3155;font-weight:700}
    .main{max-height:min(65vh,520px);overflow:auto;padding:8px 10px 10px;overflow-wrap:anywhere}
    h2{color:#fff;margin:0 0 7px;text-transform:uppercase;font:bold italic 15px/1.2 system-ui}
    p{margin:4px 0 8px;color:#d0beca}
    .row{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:4px 0;border-bottom:1px solid #2c2129}
    .row strong{text-align:right}
    article{border:1px solid #3a2932;border-radius:6px;padding:6px 8px;margin:6px 0}
    article p{margin:3px 0 0}
    .links{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}
  `;
  const dock=el('section','dock'), head=el('header');
  const svgNS='http://www.w3.org/2000/svg', fox=document.createElementNS(svgNS,'svg'), path=document.createElementNS(svgNS,'path');
  fox.setAttribute('class','fox'); fox.setAttribute('viewBox','0 0 16 16'); fox.setAttribute('aria-hidden','true');
  path.setAttribute('fill','currentColor'); path.setAttribute('d','M1 2l4.2 3.4h5.6L15 2l-1.4 7L8 14.5 2.4 9zM3.3 7l2 2 1-1zM12.7 7l-2 2-1-1z'); path.setAttribute('fill-rule','evenodd'); fox.append(path);
  const title=el('strong','brand','KITSU'); title.append(el('em',null,'V2'));
  const context=el('span','context'), pc=el('span','pc'), summary=el('div','summary');
  const nav=el('nav'), main=el('div','main'); main.id='kv2-coach-body'; nav.setAttribute('aria-label','Onglets du Coach');
  const collapse=button('−',()=>setCollapsed(!main.hidden)); collapse.setAttribute('aria-label','Replier ou ouvrir le Coach (Alt+K)'); collapse.setAttribute('aria-controls',main.id);
  head.append(fox,title,context,pc,collapse);
  dock.append(head,summary,nav,main); root.append(css,dock); document.body.append(host);

  const tabs=names.map((name,i)=>name&&button(name,()=>{session.tab=i; setPref('tab',i); render(); if([1,2,3,4,5].includes(i))loadPlan();}));
  nav.append(...tabs.filter(Boolean));
  const savedTab=getPref('tab',6);
  if (Number.isInteger(savedTab) && names[savedTab]) session.tab=savedTab;
  function setCollapsed(value) {
    main.hidden=nav.hidden=summary.hidden=value; collapse.textContent=value?'+':'−';
    collapse.setAttribute('aria-expanded',String(!value)); setPref('collapsed',value);
    if(!value) render();
  }

  const clampPos = (x,y) => {
    const rect=host.getBoundingClientRect();
    const nx=Math.max(0,Math.min(innerWidth-rect.width,Number.isFinite(x)?x:12));
    const ny=Math.max(0,Math.min(innerHeight-head.offsetHeight,Number.isFinite(y)?y:110));
    host.style.left=nx+'px'; host.style.top=ny+'px'; return {x:nx,y:ny};
  };
  const pos=getPref('position',null); clampPos(pos?.x,pos?.y);
  let drag=null;
  head.addEventListener('pointerdown',e=>{
    if(e.button!==0 || e.target.closest('button')) return;
    const r=host.getBoundingClientRect();
    drag={id:e.pointerId,x:e.clientX-r.left,y:e.clientY-r.top};
    head.setPointerCapture(e.pointerId);
  });
  head.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId)clampPos(e.clientX-drag.x,e.clientY-drag.y);});
  function stopDrag(e){if(drag?.id===e.pointerId){const r=host.getBoundingClientRect();setPref('position',{x:r.left,y:r.top});drag=null;}}
  for(const name of ['pointerup','pointercancel','lostpointercapture'])head.addEventListener(name,stopDrag);
  window.addEventListener('resize',()=>{const r=host.getBoundingClientRect();clampPos(r.left,r.top);});
  document.addEventListener('keydown',e=>{
    if(liveReady())return;
    if(!e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.repeat||e.key.toLowerCase()!=='k'||e.target?.closest?.('input,textarea,select,[contenteditable=true]'))return;
    e.preventDefault(); setCollapsed(!main.hidden);
  });

  const note=text=>main.append(el('p',null,text));
  const row=(label,value,cls)=>{const n=el('div','row');n.append(el('span',null,label),el('strong',cls,value));main.append(n);};
  const card=(title,text)=>{const n=el('article');n.append(el('strong',null,title));if(text)n.append(el('p',null,text));main.append(n);};
  const link=(label,anchor)=>{const a=el('a',null,label);a.href=LOCAL+'/#'+anchor;a.target='_blank';a.rel='noopener noreferrer';return a;};
  const links=(...items)=>{const n=el('div','links');n.append(...items);main.append(n);};
  const status=()=>session.pc?(session.pc.busy?'Moteur occupé':'Connecté'):session.pc===null?'Vérification…':'PC non joignable';

  function render() {
    context.textContent='· '+names[session.tab];
    pc.textContent='● PC'; pc.className='pc '+(session.pc?'good':'warn'); pc.title=status();
    const p=session.plan, iv=p?.invocation, fresh=iv?.mesure===true && iv.aRefaire===false, rd=iv?.roadmap;
    summary.textContent=fresh&&iv.gemmesTxt?String(iv.gemmesTxt).slice(0,300):session.pc?'Relais local connecté · lecture seule':status();
    summary.className='summary '+(fresh&&iv.gemmes==='garder'?'good':'');
    tabs.forEach((b,i)=>b?.setAttribute('aria-pressed',String(i===session.tab)));
    main.replaceChildren(el('h2',null,session.tab===6?'Santé de KitsuV2':names[session.tab]));
    if(session.tab===6){
      row('Script', 'v'+VERSION);
      row('Calcul du PC',status()+(session.pc&&Number.isFinite(session.pc.fils)?' ('+session.pc.fils+' fils)':''),session.pc?'good':'warn');
      row('Moteur du PC',session.pc?.dom||'—');
      row('Données du plan',p?date(p.t):'Non lues');
      row('Combat en direct','Non connecté','warn');
      if(session.error)note(session.error);
      links(button('Actualiser',()=>refresh(true)),link('Sauvegarde locale','sauvegarde'),link('Tableau de bord','accueil')); return;
    }
    if(!p){
      note(session.error||(session.request?'Lecture du PC…':'Pas de données locales lues.'));
      links(button('Relire le plan',()=>loadPlan(true)),link('Ouvrir KitsuV2','accueil'));
      return;
    }
    const campaign=p.dock?.campaign, worlds=array(campaign?.worlds);
    const cardName=id=>typeof p.dock?.names?.[id]==='string'?p.dock.names[id]:null;
    const named=ids=>array(ids).flat().map(cardName).filter(Boolean);
    if(session.tab===1){
      const namesToKeep=named(p.garder?.ids);
      if(namesToKeep.length)row('Cartes à garder à la Transcendance',namesToKeep.join(' · '),'good');
      if(worlds.length){
        note('Trio de référence du rapport Global. Pas forcément équipé ni possédé.');
        session.world=Math.min(session.world,worlds.length-1);
        const picker=el('select','world');picker.setAttribute('aria-label','Monde');
        worlds.forEach((w,i)=>{const o=el('option',null,w.name);o.value=String(i);picker.append(o);});
        picker.value=String(session.world);picker.onchange=()=>{session.world=Number(picker.value);render();main.querySelector('select')?.focus();};
        main.append(picker);
        const cards=array(worlds[session.world]?.cards);
        if(!cards.length)note('Pas de trio publié pour ce monde.');
        for(const c of cards){
          const modules=array(c.modules).map(g=>[g.name,g.grade,Number.isFinite(g.level)?'+'+g.level:null].filter(Boolean).join(' '));
          card(c.name,[c.rarity,Number.isFinite(c.level)?'niv. '+c.level:null,...modules].filter(Boolean).join(' · '));
        }
      } else if(!namesToKeep.length)note('Aucun trio nommé dans les résultats locaux. Lance un calcul Campagne Global.');
      links(link('Voir les trios et modules','campagne')); return;
    }
    if(session.tab===2){
      if(worlds.length){
        const c=worlds.reduce((x,w)=>({safe:x.safe+w.safe,total:x.total+w.total}),{safe:0,total:0});
        row('Global · combats au seuil de 90 %',number(c.safe)+' / '+number(c.total),'good');
        note(campaign.attempts+' essais par combat · résultats simulés.');
        for(const w of worlds)row(w.name,number(w.safe)+' / '+number(w.total));
      }
      const target=cardName(p.cible?.id), next=[...new Set(named(p.suite))].slice(0,12);
      if(target){row('Carte à entraîner',target);row('Niveau cible',number(p.cible.niveau));if(p.cible.raison)note(p.cible.raison);}
      if(target&&Number.isFinite(p.cible?.xp))row('XP',number(p.cible.xp));
      if(next.length) row('Suite',next.join(' · '));
      if(!worlds.length&&!target&&!next.length)note('Aucun plan calculé à afficher.');
      links(link('Voir la Campagne','campagne')); return;
    }
    if(session.tab===3){
      const actions=fresh?array(rd?.actions):[];
      const priorities=worlds.filter(w=>w.total>w.safe).sort((a,b)=>(b.total-b.safe)-(a.total-a.safe));
      if(priorities.length)note('Campagne Global · mondes à retravailler en priorité');
      for(const w of priorities.slice(0,5))row(w.name,number(w.total-w.safe)+' sous le seuil','warn');
      const extreme=array(campaign?.extreme);
      if(extreme.length)note('Cauchemar extrême · sans spécialiste confirmé');
      for(const f of extreme)row(f.world+' · '+f.title,f.stars+'/'+campaign.attempts+' à 3★','warn');
      if(!priorities.length&&worlds.length)note('Tous les combats du rapport Global atteignent le seuil.');
      if(!worlds.length&&!actions.length)note('Aucun rapport à jour. Lance un calcul Campagne Global.');
      if(actions.length&&rd.partial)note('Couverture partielle du catalogue.');
      for(const a of actions.slice(0,8)) if(a?.label)card(a.label,a.condition);
      if(fresh&&rd?.raison)note(rd.raison);
      links(link('Voir les résultats','campagne')); return;
    }
    if(session.tab===4){
      if(!fresh){note(iv?.aRefaire?'Mesure périmée : relance le calcul avant de dépenser.':'Aucune mesure de bannière à jour.');return;}
      if(iv.gemmesTxt)note(iv.gemmesTxt);
      const banners=array(iv.bannieres);
      if(!banners.length)note('Aucune bannière active mesurée.');
      for(const b of banners.slice(0,12)){
        if(!b?.serie)continue;
        card(b.serie,[b.carte,b.rarete,b.verdict,Number.isFinite(b.gain)?'gain simulé : '+number(b.gain)+' pts':null,b.probabilitesVerifiees===false?'taux non vérifiés':null].filter(Boolean).join(' · '));
      }
      return;
    }
    const projections=fresh?array(rd?.actions).filter(x=>x?.type==='eveil'||x?.type==='doublon'):[];
    if(!projections.length)note('Aucune projection d’éveil ou de doublon à jour.');
    for(const a of projections.slice(0,8))card(a.label,a.condition);
  }

  async function loadPlan(force=false){
    if(session.request)return session.request;
    if(!force && Date.now()-session.readAt<60000)return;
    session.readAt=Date.now();
    session.request=(async()=>{
      const reply=await get('/plan?dock=1');
      session.plan=reply&&typeof reply==='object'&&!Array.isArray(reply)&&(!reply.err||reply.dock?.campaign)?reply:null;
      session.error=session.plan?null:typeof reply?.err==='string'?reply.err:'Plan indisponible : ouvre le moteur local KitsuV2.';
    })();
    render();
    try { await session.request; } finally { session.request=null; render(); }
  }
  let pinging=false;
  async function refresh(force=false){
    if(pinging)return;
    pinging=true;
    try{
      const pcReply=await get('/ping?relay='+VERSION);
      session.pc=pcReply?.ok===true?pcReply:false;
      if(!session.pc){session.plan=null;session.readAt=0;session.error='Vérifie que KitsuV2 est ouvert sur ce PC.';}
      else if(!main.hidden)await loadPlan(force);
    } finally {pinging=false;render();}
  }
  // Independent, opt-in and write-only. Never pass the pairing key to the game.
  let sentPreview='',previewBusy=false;
  if(typeof gmMenu==='function'){
    gmMenu('KitsuV2 : appairer la collection visible',()=>{
      const key=window.prompt('Colle le code affiché dans KitsuV2 → Ma collection. Utilise uniquement ton compte Kitsu.', '');
      if(typeof key==='string'&&/^[a-f0-9]{48}$/.test(key.trim())){
        setPref('collection-preview-key',key.trim());sentPreview='';void sendCollectionPreview();
      }
    });
    gmMenu('KitsuV2 : arrêter la synchronisation visible',()=>{setPref('collection-preview-key','');sentPreview='';});
  }
  async function sendCollectionPreview(){
    if(previewBusy||document.hidden)return;
    const key=getPref('collection-preview-key','');
    if(!/^[a-f0-9]{48}$/.test(key))return;
    const cartes=scanCollectionPreview(document), signature=JSON.stringify(cartes);
    if(!cartes.length||cartes.length>2500||sentPreview===signature)return;
    previewBusy=true;
    try{
      const path='/relais/collection-visible';
      await new Promise(resolve=>{
        gmRequest({method:'POST',url:LOCAL+path,anonymous:true,redirect:'error',timeout:4500,
          headers:{'X-Kitsu-Collection-Key':key,'Content-Type':'application/json'},
          data:JSON.stringify({format:'inventaire_partiel_non_restauration',cartes}),
          onload:r=>{if(r.status===200&&(!r.finalUrl||r.finalUrl===LOCAL+path))sentPreview=signature;resolve();},
          onerror:resolve,ontimeout:resolve,onabort:resolve});
      });
    }catch{}finally{previewBusy=false;}
  }
  setInterval(()=>{void sendCollectionPreview();},30000);
  function updateVisibility() {
    const hidden=liveReady();
    host.style.display=hidden?'none':'';
    if(!hidden)void refresh();
  }
  new MutationObserver(updateVisibility).observe(document.documentElement,{attributes:true,attributeFilter:['data-kitsu-coach-ready']});
  setCollapsed(getPref('collapsed',false)===true);
  updateVisibility();
  setInterval(()=>{if(!document.hidden&&!liveReady())void refresh();},30000);
}
