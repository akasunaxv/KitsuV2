const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("kitsu", {
  ...Object.fromEntries(
    ["coach", "state", "check", "install", "engine", "releases", "script"].map((k) => [
      k,
      () => ipcRenderer.invoke(k),
    ]),
  ),
  downloadRelease: (version) => ipcRenderer.invoke("downloadRelease", version),
  ended: (f) => ipcRenderer.on("panel-ended", f),
  importCollection: (s) => ipcRenderer.invoke("importCollection",s),
  seed: (s) => ipcRenderer.invoke("seed", s),
  readCoach: () => ipcRenderer.invoke("readCoach"),
  classic: (s) => ipcRenderer.invoke("classic", s),
  guide: (v) => ipcRenderer.invoke("guide", v),
  onState: (f) => ipcRenderer.on("state", (_, s) => f(s)),
  onCollection: (f) => ipcRenderer.on("collection", (_, s) => f(s)),
  onEngineUpdate: (f) => ipcRenderer.on("engine-updated", (_, info) => f(info)),
  onPanelReload: (f) => ipcRenderer.on("panel-reload", f),
});
