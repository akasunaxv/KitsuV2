const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("kitsu", {
  ...Object.fromEntries(
    ["coach", "state", "check", "engine", "releases", "script"].map((k) => [
      k,
      () => ipcRenderer.invoke(k),
    ]),
  ),
  classic: (s) => ipcRenderer.invoke("classic", s),
  guide: (v) => ipcRenderer.invoke("guide", v),
  onState: (f) => ipcRenderer.on("state", (_, s) => f(s)),
  onCollection: (f) => ipcRenderer.on("collection", (_, s) => f(s)),
});
