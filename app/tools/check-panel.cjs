const {app,BrowserWindow}=require('electron');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const http=require('node:http');
const {once}=require('node:events');
app.whenReady().then(async()=>{
 const html=readFileSync(join(__dirname,'../../moteur/panneau/index.html'),'utf8');
 const server=http.createServer((req,res)=>{
  res.setHeader('Content-Type','text/html; charset=utf-8');
  if(req.url==='/host')return res.end('<script>window.ready=false;onmessage=e=>{if(e.data==="ready")window.ready=true}</script><iframe sandbox="allow-scripts allow-same-origin allow-modals allow-downloads allow-forms" src="/#accueil"></iframe>');
  if(req.url==='/')return res.end(html);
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
  return {ready:window.ready,missing,campaign:!!campaign&&d.defaultView.getComputedStyle(campaign).display!=='none'};
 })()`);
 console.log('Panel smoke',JSON.stringify(result));
 app.exit(result.ready&&result.campaign&&!result.missing.length?0:1);
}).catch(e=>{console.error(e);app.exit(1)});
