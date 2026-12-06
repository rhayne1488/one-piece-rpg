// Desktop app shell: runs the local server inside this process and opens the game in a window.
// CommonJS on purpose: package.json is "type": "module", and Electron's main process is most
// predictable as CJS. The server is ESM and is pulled in with a dynamic import().

const { app, BrowserWindow, shell } = require("electron");
const path = require("node:path");

const APP_ROOT = path.join(__dirname, "..");
let mainWindow = null;

const createMainWindow = () => {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 640,
    autoHideMenuBar: true,
    backgroundColor: "#07192e",
    show: false,
    title: "One Piece: Grand Line Saga",
    icon: path.join(APP_ROOT, "build", "icon.png"),
  });
  // Outside links open in the real browser rather than replacing the game.
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });
  win.once("ready-to-show", () => win.show());
  return win;
};

// Starting the server is importing it: server.js calls app.listen() at module scope.
const boot = async () => {
  await import(`file://${path.join(APP_ROOT, "server", "server.js").replace(/\\/g, "/")}`);
  mainWindow = createMainWindow();
  await mainWindow.loadURL(`http://localhost:${process.env.PORT || 3000}`);
};

// One instance only: a second launch would hit EADDRINUSE on the server port.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
  app.whenReady().then(boot);
  app.on("window-all-closed", () => app.quit());
}
