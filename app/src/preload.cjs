const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('kitsu',{
 ...Object.fromEntries(['state','check','engine','releases','script'].map(k=>[k,()=>ipcRenderer.invoke(k)])),
 onState:f=>ipcRenderer.on('state',(_,s)=>f(s)),onCollection:f=>ipcRenderer.on('collection',(_,s)=>f(s))
})
