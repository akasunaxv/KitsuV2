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
const { load } = require("./assets.cjs");
const url = pathToFileURL(join(__dirname, "../ui/index.html")).href;
const base = "https://github.com/akasunaxv/KitsuV2/releases/latest";
let win, tray, server, guide;
const state = {
  version: app.getVersion(),
  update: "En attente",
  status: "absent",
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
let checking = false,
  ready = false;
async function check() {
  if (!app.isPackaged) return notify({ update: "Développement local" });
  if (checking || ready) return;
  checking = true;
  notify({ update: "Recherche en cours…" });
  try {
    const result = await autoUpdater.checkForUpdates();
    if (result?.downloadPromise) await result.downloadPromise;
  } catch {
    notify({
      update: "Échec de la vérification ou du téléchargement. Réessaye.",
    });
  } finally {
    checking = false;
  }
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
    let cached, classic, child, starting;
    const engine = () =>
      (cached ??= load(join(app.getPath("userData"), "engine6"), (...args) =>
        net.fetch(...args),
      ).catch((e) => {
        cached = null;
        throw e;
      }));
    handle("engine", engine);
    handle("coach", () =>
      shell.openExternal(base + "/download/coach-classique.user.js"),
    );
    handle("classic", async (save) => {
      if (classic && !classic.isDestroyed()) {
        classic.show();
        classic.focus();
        return;
      }
      if (starting) return;
      starting = true;
      try {
        const root = app.isPackaged
          ? process.resourcesPath
          : join(__dirname, "../..");
        child ??= await require("./classic.cjs").start(
          join(root, "moteur"),
          join(app.getPath("userData"), "classique"),
          await engine(),
          app.getVersion(),
          () => {
            child = null;
            classic?.close();
          },
          save,
        );
        classic = new BrowserWindow({
          title: "KitsuV2",
          icon,
          width: 1390,
          height: 940,
          autoHideMenuBar: true,
          backgroundColor: "#101116",
          webPreferences: {
            sandbox: true,
            contextIsolation: true,
            nodeIntegration: false,
          },
        });
        classic.removeMenu();
        classic.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
        classic.webContents.on("will-navigate", (e, to) => {
          if (!to.startsWith("http://127.0.0.1:47124/")) e.preventDefault();
        });
        classic.once("closed", () => {
          classic = null;
        });
        await classic.loadURL("http://127.0.0.1:47124/#calculs");
      } finally {
        starting = false;
      }
    });
    app.on("will-quit", () => child?.kill());
    handle("check", check);
    handle("script", () =>
      shell.openExternal(base + "/download/kitsu_v2.user.js"),
    );
    handle("releases", () => shell.openExternal(base));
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
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.on("update-available", (i) =>
      notify({ update: "Téléchargement de la v" + i.version }),
    );
    autoUpdater.on("download-progress", (p) =>
      notify({ update: "Téléchargement · " + Math.round(p.percent) + " %" }),
    );
    autoUpdater.on("update-not-available", () =>
      notify({ update: "Application à jour" }),
    );
    autoUpdater.on("update-downloaded", (i) => {
      ready = true;
      notify({
        update: "v" + i.version + " prête · installation à la fermeture",
      });
    });
    autoUpdater.on("error", () =>
      notify({ update: "Mise à jour indisponible. Réessaye." }),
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
      setInterval(check, 14400000).unref();
    }
  });
app.on("second-instance", () => {
  win?.show();
  win?.focus();
});
app.on("window-all-closed", () => app.quit());
app.on("will-quit", () => server?.close());
