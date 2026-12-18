const {
  app,
  net,
  Menu,
  Tray,
  BrowserWindow,
  ipcMain,
  shell,
} = require("electron");
const { autoUpdater } = require("electron-updater");
const { join } = require("node:path");
const { pathToFileURL } = require("node:url");
const { bridge } = require("./bridge.cjs");
const {switchEngine,pollCollection}=require("./coach-refresh.cjs");
const { load, fingerprint } = require("./assets.cjs");
const url = pathToFileURL(join(__dirname, "../ui/index.html")).href;
const base = "https://github.com/akasunaxv/KitsuV2/releases/latest";
const {coachStatus,coachUrl}=require("./coach-version.cjs");
let win, tray, server, guide;
const state = {
  version: app.getVersion(),
  update: "En attente",
  status: "absent",
  engineStatus: "Vérification du moteur en attente",
  engineVersion: null,
};
function send(ch, data) {
  if (win && !win.isDestroyed()) win.webContents.send(ch, data);
}
function notify(delta) {
  if (delta.collection) return send("collection", delta.collection);
  Object.assign(state, delta);
  send("state", state);
}
function handle(name, fn) {
  ipcMain.handle(name, (e, value) => {
    if (
      e.senderFrame !== win.webContents.mainFrame ||
      e.senderFrame.url !== url
    )
      throw Error("Accès refusé");
    return fn(value);
  });
}
if (!app.requestSingleInstanceLock()) app.quit();
else
  app.whenReady().then(async () => {
    app.setAppUserModelId("io.github.akasunaxv.kitsuv2");
    Menu.setApplicationMenu(null);
    const icon = join(__dirname, "../build/icon.png");
    win = new BrowserWindow({
      title: "KitsuV2",
      icon,
      width: 1380,
      height: 940,
      minWidth: 940,
      minHeight: 660,
      backgroundColor: "#090a0f",
      autoHideMenuBar: true,
      webPreferences: {
        preload: join(__dirname, "preload.cjs"),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });
    win.removeMenu();
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.webContents.on("will-navigate", (e) => e.preventDefault());
    win.webContents.session.setPermissionRequestHandler((wc, permission, cb) =>
      cb(false),
    );
    handle("state", () => state);
    let cached, child, starting, lastEngineVersion = null;
    let rejectedVersion = null, activeFiles = null, pendingClassicFiles = null, engineRefreshRunning = false, restartingClassic = false;
    const engineDir = join(app.getPath("userData"), "engine6");
    const engine = (refresh = false) => {
      if (refresh) cached = null;
      return (cached ??= load(engineDir, (...args) => net.fetch(...args))
        .then((files) => {
          lastEngineVersion = fingerprint(files);
          return files;
        })
        .catch((e) => {
          cached = null;
          throw e;
        }));
    };
    handle("engine", () => engine());
    handle("coach", () =>
      shell.openExternal(coachUrl(app.getVersion())),
    );
    const classicData = join(app.getPath("userData"), "classique");
    const classicRoot = app.isPackaged
      ? process.resourcesPath
      : join(__dirname, "../..");
    const classicClosed = () => {
      child = null;
      if (!restartingClassic) send("panel-ended");
    };
    let enginePrepareQueue = Promise.resolve(), preparedEngineVersion = null;
    const prepareClassicEngine = (files) => {
      const requested = fingerprint(files);
      const operation = enginePrepareQueue.then(async () => {
        if (preparedEngineVersion === requested) return requested;
        const installed = await require("./classic.cjs").prepare(
          join(classicRoot, "moteur"),
          classicData,
          files,
        );
        preparedEngineVersion = installed;
        return installed;
      });
      enginePrepareQueue = operation.catch(() => {});
      return operation;
    };
    handle("importCollection", (save) => require("./classic.cjs").importCollection(classicData, save));
    handle("seed", (save) => require("./classic.cjs").seed(classicData, save));
    handle("readCoach", async () => {
      // The local Coach engine owns the save file. Start it before trying to
      // read that file; otherwise the confirmation succeeds but there is no
      // process syncing the game collection into classicData yet.
      await startClassic();
      const fs = require("node:fs/promises");
      const file = join(classicData, "data", "sauvegarde.json");
      const deadline = Date.now() + 15000;
      let lastError;
      // The userscript may need a moment to reconnect to the freshly started
      // local server and send its first snapshot.
      while (Date.now() < deadline) {
        try {
          const save = JSON.parse(await fs.readFile(file, "utf8"));
          if (
            save?.owned &&
            save?.lv &&
            !Array.isArray(save.owned) &&
            !Array.isArray(save.lv) &&
            Object.keys(save.owned).length
          ) {
            return save;
          }
          lastError = Error("La sauvegarde du Coach est vide ou invalide.");
        } catch (e) {
          lastError = e;
        }
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
      throw Error(
        "Aucune collection reçue du Coach après 15 secondes. Vérifie que le jeu est ouvert et que le Coach est connecté. " +
          (lastError?.message || ""),
      );
    });
    const startClassic = async (save) => {
      if (starting) return starting;
      if (child) return true;
      starting = (async () => {
        const files = pendingClassicFiles || await engine();
        const version = await prepareClassicEngine(files);
        child ??= await require("./classic.cjs").startPrepared(
          join(classicRoot, "moteur"),
          classicData,
          version,
          app.getVersion(),
          classicClosed,
          save,
        );
        activeFiles = files;
        if(pendingClassicFiles===files)pendingClassicFiles=null;
        return true;
      })();
      try {
        return await starting;
      } finally {
        starting = null;
      }
    };
    const applyClassicEngineIfIdle = async (busy) => {
      if (!child || !pendingClassicFiles || busy || restartingClassic || starting)
        return false;
      restartingClassic = true;
      const previous = child;
      const files = pendingClassicFiles;
      starting = (async () => {
        await new Promise((resolve,reject) => {
          const timer = setTimeout(() => {
            reject(Error("Le Coach précédent ne répond pas."));
          }, 7000);
          previous.once("close", () => {
            clearTimeout(timer);
            resolve();
          });
          previous.kill();
        });
        if (child === previous) child = null;
        const next = await switchEngine(files,activeFiles,async candidate=>{
          const version = await prepareClassicEngine(candidate);
          return require("./classic.cjs").startPrepared(
            join(classicRoot,"moteur"),classicData,version,app.getVersion(),classicClosed,null,
          );
        });
        child = next.child;
        activeFiles = next.files;
        if (pendingClassicFiles === files) pendingClassicFiles = null;
        rejectedVersion = next.restored ? fingerprint(files) : null;
        if (next.restored) {
          cached = Promise.resolve(activeFiles);
          lastEngineVersion = fingerprint(activeFiles);
        }
        notify({
          engineStatus: next.restored ? "Mise à jour incompatible · moteur précédent restauré" : "Moteur du Coach actualisé",
          engineVersion: fingerprint(activeFiles),
        });
        if(!next.restored)send("engine-updated", {version:fingerprint(activeFiles)});
        send("panel-reload");
        return true;
      })();
      try {
        return await starting;
      } catch {
        pendingClassicFiles ??= files;
        if(!child)send("panel-ended");
        notify({
          engineStatus: "Mise à jour téléchargée · redémarrage du Coach à réessayer",
        });
        return false;
      } finally {
        starting = null;
        restartingClassic = false;
      }
    };
    handle("classic", startClassic);
    let polling = false, coachStamp = "", lastCoach=null,lastRelay=null;
    const pollCoach = async () => {
      if (!child || polling) return;
      polling = true;
      try {
        const response = await fetch("http://127.0.0.1:47124/ping", { signal: AbortSignal.timeout(2500) });
        if (!response.ok) throw Error("Serveur local indisponible");
        const { scriptVu, relaisVu, busy: engineBusy } = await response.json();
        lastCoach=scriptVu;lastRelay=relaisVu;
        const next=coachStatus(app.getVersion(),lastCoach,Date.now(),lastRelay);
        if(Object.keys(next).some(k=>state[k]!==next[k]))notify(next);
        const fs = require("node:fs/promises");
        const file = join(classicData, "data", "sauvegarde.json");
        coachStamp = await pollCollection({file,stamp:coachStamp,fs,send}).catch(()=>coachStamp);
        if (engineBusy === false) await applyClassicEngineIfIdle(false);
      } catch { /* Retry on the next poll; never replace a valid save with an error. */
        const next=coachStatus(app.getVersion(),lastCoach,Date.now(),lastRelay);
        if(Object.keys(next).some(k=>state[k]!==next[k]))notify(next);
      }
      finally { polling = false; }
    };
    const coachTimer = setInterval(pollCoach, 5000);
    const engineTimer = setInterval(async () => {
      if (engineRefreshRunning || restartingClassic || starting) return;
      engineRefreshRunning = true;
      const previous = lastEngineVersion;
      try {
        const files = await engine(true);
        const current = fingerprint(files);
        if (activeFiles && rejectedVersion === current) {
          cached = Promise.resolve(activeFiles);
          lastEngineVersion = fingerprint(activeFiles);
          notify({engineStatus:"Moteur incompatible ignoré pour cette session",engineVersion:lastEngineVersion});
        } else if (files.__stale) {
          notify({
            engineStatus: "Vérification impossible · moteur précédent conservé",
            engineVersion: current,
          });
        } else if (!previous || current !== previous || (child && activeFiles && fingerprint(activeFiles)!==current && !pendingClassicFiles)) {
          if (child || starting) {
            pendingClassicFiles = files;
            notify({
              engineStatus: "Nouveau moteur détecté · installation après le démarrage ou le calcul en cours",
              engineVersion: current,
            });
          } else {
            await prepareClassicEngine(files);
            pendingClassicFiles = null;
            notify({
              engineStatus: "Moteur Kitsu actualisé automatiquement",
              engineVersion: current,
            });
            send("engine-updated", { previous, version: current });
          }
        } else {
          notify({ engineStatus: "Moteur Kitsu à jour", engineVersion: current });
        }
      } catch {
        notify({
          engineStatus: "Vérification impossible · moteur précédent conservé",
        });
      } finally {
        engineRefreshRunning = false;
      }
    }, 15 * 60 * 1000);
    engineTimer.unref();
    engine().then(async (files) => {
      await prepareClassicEngine(files);
      notify({
        engineStatus: files.__stale
          ? "Vérification impossible · moteur précédent conservé"
          : "Moteur Kitsu vérifié et prêt",
        engineVersion: fingerprint(files),
      });
    }).catch(() => {
      notify({ engineStatus: "Moteur Kitsu indisponible · version locale conservée" });
    });
    app.on("will-quit", () => require("node:timers").clearInterval(coachTimer));
    app.on("will-quit", () => require("node:timers").clearInterval(engineTimer));
    app.on("will-quit", () => child?.kill());
    const {check,install}=require('./updater.cjs').attach(autoUpdater,notify,app.isPackaged);
    handle("check", check);
    handle("install",install);
    handle("script", () =>
      shell.openExternal(coachUrl(app.getVersion())),
    );
    handle("releases", () => shell.openExternal(base));
    handle("downloadRelease", (value) => {
      const version=String(state.availableVersion||value||"");
      if(!/^\d+\.\d+\.\d+$/.test(version)||!require("semver").valid(version)||!require("semver").gt(version,app.getVersion()))return shell.openExternal(base);
      return shell.openExternal("https://github.com/akasunaxv/KitsuV2/releases/download/v"+version+"/KitsuV2-Setup-"+version+".exe");
    });
    handle("guide", (value) => {
      if (typeof value === "string" && value.length <= 5000) guide = value;
    });
    server = bridge(47123, notify, () => guide);
    server.on("error", () => notify({ status: "port occupé" }));
    await win.loadURL(url);
    tray = new Tray(icon);
    tray.setToolTip("KitsuV2");
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: "Afficher", click: () => win.show() },
        { label: "Quitter", click: () => app.quit() },
      ]),
    );
    if (process.argv.includes("--verify-installation")) {
      setTimeout(() => app.exit(2), 30000);
      win.webContents
        .executeJavaScript(
          `(async()=>{
 for(let i=0;i<80;i++){
 if(document.querySelectorAll('.tile').length===4&&document.querySelector('.logo img')?.naturalWidth&&document.querySelector('#v').textContent.includes('v'+(await window.kitsu.state()).version))return true
 await new Promise(resolve=>setTimeout(resolve,200))
 }
 return false
 })()`,
        )
        .then((ok) => app.exit(ok && !win.isMenuBarVisible() ? 0 : 3))
        .catch(() => app.exit(4));
    } else {
      check();
      const updateTimer = setInterval(check, 15 * 60 * 1000);
      updateTimer.unref();
      win.on('focus', () => check());
    }
  });
app.on("second-instance", () => {
  win?.show();
  win?.focus();
});
app.on("window-all-closed", () => app.quit());
app.on("will-quit", () => server?.close());
