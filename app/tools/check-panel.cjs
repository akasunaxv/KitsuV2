const {app,BrowserWindow}=require('electron');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const http=require('node:http');
const {once}=require('node:events');
app.whenReady().then(async()=>{
 const html=readFileSync(join(__dirname,'../../moteur/panneau/index.html'),'utf8');
 let keepPosts=0;
 const server=http.createServer((req,res)=>{
  res.setHeader('Content-Type','text/html; charset=utf-8');
  if(req.url==='/host')return res.end('<script>window.ready=false;onmessage=e=>{if(e.data==="ready")window.ready=true}</script><iframe sandbox="allow-scripts allow-same-origin allow-modals allow-downloads allow-forms" src="/#accueil"></iframe>');
  if(req.url==='/')return res.end(html);
  if(req.url==='/api/garder/calcul'&&req.method==='POST'){keepPosts++;res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({id:42,palier:3}))}
  if(req.url==='/api/garder'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({provisional:true,palier:2,palierReel:2,places:5,office:[],cartes:[{id:1,nom:'LR témoin',stars:2,level:99}],campagne:{}}))}
  if(req.url==='/api/plan'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({invocation:{mesure:false}}))}
  res.writeHead(503,{'Content-Type':'application/json'});res.end('{"err":"Offline smoke test"}');
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const win=new BrowserWindow({show:false,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}});
 const base='http://127.0.0.1:'+server.address().port;
 win.webContents.session.webRequest.onBeforeRequest((d,cb)=>cb({cancel:!d.url.startsWith(base+'/')&&!d.url.startsWith('data:')}));
 win.webContents.on('console-message',(_event,level,message,line)=>{if(level>=2)console.log('panel',line,String(message).slice(0,200))});
 setTimeout(()=>app.exit(2),25000);
 await win.loadURL(base+'/host');
 const result=await win.webContents.executeJavaScript(`(async()=>{
  for(let i=0;i<80&&!window.ready;i++)await new Promise(r=>setTimeout(r,100));
  const d=document.querySelector('iframe').contentDocument;
  const selectors=['#nav','#p-accueil','#dbModes','#v2tools','#p-campagne','#v2campaign','#v2campaign-global'];
  const missing=selectors.filter(x=>!d.querySelector(x));
  const link=d.querySelector('#nav a[href="#campagne"]');
  if(link)link.click();
  await new Promise(r=>setTimeout(r,250));
  const campaign=d.querySelector('#p-campagne');
  const launcher=d.querySelector('#v2LocalCoachOpen'),dock=d.querySelector('#v2LocalCoach');
  const startsClosed=!!dock&&dock.hidden;
  launcher?.click();
  const opens=!!dock&&!dock.hidden&&dock.querySelectorAll('[data-coach-tab]').length===7;
  dock?.querySelector('[data-coach-tab="plan"]')?.click();
  const plan=!!dock?.querySelector('#v2LocalCoachBody')?.textContent.includes('Aucun rapport calculé');
  dock?.querySelector('button[aria-label="Fermer le Coach"]')?.click();
  const campaignVisible=!!campaign&&d.defaultView.getComputedStyle(campaign).display!=='none';
  d.querySelector('#nav a[href="#resultats"]')?.click();
  const progressPage=d.querySelector('#p-resultats');
  for(let i=0;i<60&&!progressPage?.querySelector('#invocationProgress');i++)await new Promise(r=>setTimeout(r,50));
  for(let i=0;i<60&&!progressPage?.querySelector('#gdBox')?.textContent.includes('LR témoin');i++)await new Promise(r=>setTimeout(r,50));
  const keepBox=progressPage?.querySelector('#gdBox');
  const progressText=progressPage?.textContent||'';
  const advanced=Array.from(progressPage?.querySelectorAll('details')||[]).find(x=>x.querySelector('summary')?.textContent==='Analyse avancée');
  advanced?.querySelector('summary')?.click();
  const progress=!!progressPage&&d.defaultView.getComputedStyle(progressPage).display!=='none'
    &&!!keepBox&&d.defaultView.getComputedStyle(keepBox).display!=='none'&&keepBox.textContent.includes('LR témoin')&&keepBox.textContent.includes('Liste provisoire')
    &&progressText.includes('Comparer les bannières ouvertes')&&!!advanced?.open&&progressText.includes('Lancer le catalogue complet')
    &&!(/Objectif stratégique|Centre stratégique|Priorité XP|Conseils complémentaires/.test(progressText));
  keepBox?.querySelector('#gdCalculate')?.click();
  d.querySelector('#nav a[href="#collectionv2"]')?.click();await new Promise(r=>setTimeout(r,150));
  const inventory=d.querySelector('#p-collectionv2')?.textContent.includes('Exporter mes cartes et modules');
  return {inventory,ready:window.ready,missing,campaign:campaignVisible,progress,coach:startsClosed&&opens&&plan&&dock.hidden};
 })()`);
 console.log('Panel smoke',JSON.stringify(result));
 app.exit(keepPosts===1&&result.inventory&&result.ready&&result.campaign&&result.progress&&result.coach&&!result.missing.length?0:1);
}).catch(e=>{console.error(e);app.exit(1)});
