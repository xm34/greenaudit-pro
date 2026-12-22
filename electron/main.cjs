'use strict';
// Green Audit Pro desktop app: Electron main process.
// Serves the built React app from app://local/ and runs the whole backend
// (data store, files, analysis functions, AI) locally.

const { app, BrowserWindow, protocol, ipcMain, shell, dialog, Menu, safeStorage, session, net } = require('electron');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pathToFileURL } = require('url');

const { Store } = require('./backend/store.cjs');
const { Files, mimeFor } = require('./backend/files.cjs');
const { Settings } = require('./backend/settings.cjs');
const { LLM } = require('./backend/llm.cjs');
const { makeServerClient } = require('./backend/client.cjs');
const { FunctionRuntime } = require('./backend/functions.cjs');
const { Agents } = require('./backend/agents.cjs');
const backup = require('./backend/backup.cjs');
const { seedReferenceData } = require('./backend/seed.cjs');

const APP_ORIGIN = 'app://local';
const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const FUNCTIONS_DIR = path.join(__dirname, 'build', 'functions');
const AGENTS_DIR = path.join(ROOT, 'base44', 'agents');
const SEED_DIR = path.join(__dirname, 'seed');
const DEFAULT_CLOUD_URL = 'https://green-audit-pro.base44.app';

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
]);

// Lets tests (and portable setups) keep data in a folder of their choice.
if (process.env.GREENAUDIT_USER_DATA) {
  app.setPath('userData', path.resolve(process.env.GREENAUDIT_USER_DATA));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
}

let mainWindow = null;
let backend = null;

function createBackend() {
  const userData = app.getPath('userData');
  const settings = new Settings(path.join(userData, 'settings.json'), safeStorage);
  const store = new Store(path.join(userData, 'data'), { getUser: () => settings.user() });
  const files = new Files(path.join(userData, 'files'));
  const llm = new LLM({ settings, files });
  let runtime;
  const client = makeServerClient({ store, files, llm, settings, invokeFunction: (n, p) => runtime.invoke(n, p) });
  runtime = new FunctionRuntime({ dir: FUNCTIONS_DIR, env: (n) => settings.env(n), client, files });
  const agents = new Agents({
    store,
    llm,
    agentsDir: AGENTS_DIR,
    onUpdate: (id, conv) => send('conversation', { id, ...conv }),
  });
  store.onChange((evt) => send('entity', { entity: evt.entity, type: evt.type, id: evt.id }));
  seedReferenceData(store, SEED_DIR);
  return { settings, store, files, llm, client, runtime, agents, userData };
}

function send(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(`ga:event:${channel}`, payload);
}

// ---------------------------------------------------------------- protocol
function registerAppProtocol() {
  protocol.handle('app', async (request) => {
    const url = new URL(request.url);
    if (url.host !== 'local') return new Response('Not found', { status: 404 });
    const pathname = decodeURIComponent(url.pathname);

    if (pathname.startsWith('/report/')) {
      const html = reports.get(pathname.slice('/report/'.length));
      if (!html) return new Response('Not found', { status: 404 });
      return new Response(html, {
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'content-security-policy': "default-src 'none'; img-src app: data:; style-src 'unsafe-inline'",
        },
      });
    }

    if (pathname.startsWith('/files/')) {
      const file = backend.files.resolve(request.url);
      if (!file) return new Response('Not found', { status: 404 });
      return new Response(fs.readFileSync(file), {
        headers: { 'content-type': mimeFor(file), 'cache-control': 'no-cache' },
      });
    }

    // Static app files with SPA fallback to index.html.
    let target = path.normalize(path.join(DIST, pathname));
    if (!target.startsWith(DIST)) return new Response('Forbidden', { status: 403 });
    if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) target = path.join(DIST, 'index.html');
    return net.fetch(pathToFileURL(target).toString());
  });
}

// ---------------------------------------------------------------- RPC
function serializeError(err) {
  return {
    __error: true,
    message: err?.message || String(err),
    status: err?.status || err?.response?.status || 500,
    data: err?.data ?? err?.response?.data ?? null,
    code: err?.code || null,
  };
}

function bytesFromRenderer(file) {
  if (!file || !file.data) throw new Error('No file given');
  return { data: Buffer.from(file.data), name: file.name, type: file.type };
}

function rpcHandlers() {
  const { store, files, llm, runtime, agents, settings } = backend;
  const core = backend.client.integrations.Core;
  return {
    'entities.list': (entity, ...a) => store.list(entity, ...a),
    'entities.filter': (entity, ...a) => store.filter(entity, ...a),
    'entities.get': (entity, id) => store.get(entity, id),
    'entities.create': (entity, data) => store.create(entity, data),
    'entities.bulkCreate': (entity, data) => store.bulkCreate(entity, data),
    'entities.update': (entity, id, data) => store.update(entity, id, data),
    'entities.updateMany': (entity, q, data) => store.updateMany(entity, q, data),
    'entities.bulkUpdate': (entity, data) => store.bulkUpdate(entity, data),
    'entities.upsert': (entity, r) => store.upsert(entity, r),
    'entities.delete': (entity, id) => store.delete(entity, id),
    'entities.deleteMany': (entity, q) => store.deleteMany(entity, q),
    'entities.count': (entity, q) => store.count(entity, q),

    'functions.invoke': (name, payload) => runtime.invoke(name, payload),

    'core.InvokeLLM': (p) => llm.invoke(p),
    'core.UploadFile': (p) => core.UploadFile({ file: bytesFromRenderer(p.file) }),
    'core.UploadPrivateFile': (p) => core.UploadPrivateFile({ file: bytesFromRenderer(p.file) }),
    'core.CreateFileSignedUrl': (p) => core.CreateFileSignedUrl(p),
    'core.ExtractDataFromUploadedFile': (p) => llm.extract(p),
    'core.GenerateImage': (p) => core.GenerateImage(p),
    'core.SendEmail': (p) => core.SendEmail(p),
    'core.SendSMS': (p) => core.SendSMS(p),

    'auth.me': () => settings.user(),
    'auth.updateMe': (data) => backend.client.auth.updateMe(data),

    'agents.listConversations': (p) => agents.listConversations(p),
    'agents.getConversation': (id) => agents.getConversation(id),
    'agents.createConversation': (p) => agents.createConversation(p),
    'agents.addMessage': (conv, msg) => agents.addMessage(conv, msg),

    'settings.get': () => settings.publicView(),
    'settings.update': (patch) => settings.update(patch),
    'settings.testAi': async () => {
      const text = await llm.invoke({ prompt: 'Reply with the single word OK.' });
      return { ok: true, reply: String(text).slice(0, 200), model: llm.currentModel() };
    },

    'app.info': () => ({
      version: app.getVersion(),
      dataFolder: backend.userData,
      counts: Object.fromEntries(store.entities().map((e) => [e, store.count(e)])),
      defaultCloudUrl: DEFAULT_CLOUD_URL,
    }),
    'app.openDataFolder': () => shell.openPath(backend.userData),
    'app.openFile': (ref) => openFileRef(ref),
    'report.savePdf': (p) => saveReportPdf(p),
    'backup.export': () => exportBackupDialog(),
    'backup.restore': () => restoreBackupDialog(),
    'backup.importCloud': (url) => importFromCloud(url),
  };
}

function registerIpc() {
  const handlers = rpcHandlers();
  ipcMain.handle('ga:rpc', async (event, method, args) => {
    const origin = event.senderFrame?.url || '';
    if (!origin.startsWith(`${APP_ORIGIN}/`)) return serializeError(new Error('Forbidden'));
    const fn = handlers[method];
    if (!fn) return serializeError(new Error(`Unknown method ${method}`));
    try {
      const result = await fn(...(Array.isArray(args) ? args : []));
      return result === undefined ? null : JSON.parse(JSON.stringify(result));
    } catch (err) {
      console.error(`[rpc] ${method} failed:`, err);
      return serializeError(err);
    }
  });
}

// ---------------------------------------------------------------- files & backups
async function openFileRef(ref) {
  const local = backend.files.resolve(ref);
  if (local) return shell.openPath(local);
  if (/^https?:\/\//i.test(ref)) return shell.openExternal(ref);
  throw new Error('File not found');
}

// Reports waiting to be printed, served to a hidden window at app://local/report/<id>.
const reports = new Map();

// Turns report HTML into a PDF where the user chooses, then opens it.
async function saveReportPdf({ html, name }) {
  if (typeof html !== 'string' || !html) throw new Error('There is no report to save.');
  const fileName = `${String(name || 'Report').replace(/[<>:"/\\|?*\x00-\x1f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'Report'}.pdf`;
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: 'Save report as PDF',
    defaultPath: path.join(app.getPath('documents'), fileName),
    filters: [{ name: 'PDF', extensions: ['pdf'] }],
  });
  if (canceled || !filePath) return { canceled: true };

  const id = crypto.randomUUID();
  reports.set(id, html);
  const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true, javascript: false } });
  try {
    await win.loadURL(`${APP_ORIGIN}/report/${id}`);
    const pdf = await win.webContents.printToPDF({
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: true,
      headerTemplate: '<span></span>',
      footerTemplate: '<div style="width:100%;text-align:center;font:8px Arial,sans-serif;color:#64748b">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
    });
    try {
      fs.writeFileSync(filePath, pdf);
    } catch (err) {
      if (['EBUSY', 'EPERM', 'EACCES'].includes(err.code)) throw new Error('That file could not be replaced. If it is open in another program, close it there or choose a different name.');
      throw err;
    }
  } finally {
    reports.delete(id);
    win.destroy();
  }
  const openError = await shell.openPath(filePath);
  return { canceled: false, filePath, opened: !openError };
}

async function exportBackupDialog() {
  const stamp = new Date().toISOString().slice(0, 10);
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: 'Export backup',
    defaultPath: `green-audit-pro-backup-${stamp}.json`,
    filters: [{ name: 'Green Audit Pro backup', extensions: ['json'] }],
  });
  if (canceled || !filePath) return { canceled: true };
  fs.writeFileSync(filePath, JSON.stringify(backup.exportBackup(backend.store), null, 1));
  return { canceled: false, filePath };
}

async function restoreBackupDialog() {
  const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
    title: 'Import backup',
    properties: ['openFile'],
    filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  if (canceled || !filePaths?.[0]) return { canceled: true };
  const counts = backup.restoreFromFile(backend.store, filePaths[0]);
  return { canceled: false, counts };
}

// Opens the Base44-hosted app in a separate window. Once the user is signed
// in there, reads all records through the app's own API and merges them
// into the local database (same ids, so links between records survive).
function importFromCloud(rawUrl) {
  let url;
  try {
    url = new URL(rawUrl || DEFAULT_CLOUD_URL);
    if (url.protocol !== 'https:') throw new Error('bad');
  } catch {
    throw new Error('Enter the full https:// address of your Base44 app.');
  }
  return new Promise((resolve, reject) => {
    const win = new BrowserWindow({
      parent: mainWindow,
      width: 1100,
      height: 800,
      title: 'Sign in to import your Base44 data',
      autoHideMenuBar: true,
      webPreferences: { partition: 'persist:base44-import', contextIsolation: true, sandbox: true },
    });
    // Some sign-in providers refuse browsers that identify as Electron.
    win.webContents.setUserAgent(win.webContents.getUserAgent().replace(/\s?(Electron|green-audit-pro)\/\S+/gi, ''));
    win.webContents.setWindowOpenHandler(({ url: u }) => ({
      action: 'allow',
      overrideBrowserWindowOptions: { parent: win, webPreferences: { partition: 'persist:base44-import', sandbox: true } },
    }));

    let done = false;
    const finish = (fn, value) => {
      if (done) return;
      done = true;
      clearInterval(timer);
      clearTimeout(timeout);
      if (!win.isDestroyed()) win.close();
      fn(value);
    };
    const check = async () => {
      if (done || win.isDestroyed()) return;
      let here;
      try { here = new URL(win.webContents.getURL()); } catch { return; }
      if (here.host !== url.host) return; // still on the sign-in pages
      try {
        const result = await win.webContents.executeJavaScript(backup.cloudExportScript(backup.IMPORT_ENTITIES), true);
        if (!result?.ready) return;
        const counts = backup.importRecords(backend.store, result.entities);
        finish(resolve, { counts, errors: result.errors || {} });
      } catch (err) {
        console.error('[import] read failed', err);
      }
    };
    const timer = setInterval(check, 2500);
    const timeout = setTimeout(() => finish(reject, new Error('Import timed out. Try again.')), 15 * 60 * 1000);
    win.on('closed', () => finish(reject, Object.assign(new Error('Import cancelled.'), { code: 'CANCELLED' })));
    win.loadURL(url.toString());
  });
}

// ---------------------------------------------------------------- window
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 650,
    show: false,
    title: 'Green Audit Pro',
    icon: path.join(__dirname, 'icons', 'icon.png'),
    backgroundColor: '#ffffff',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.maximize();
    mainWindow.show();
  });

  // Links to the web open in the user's browser; our own files open in the
  // program Windows uses for that file type.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(`${APP_ORIGIN}/files/`)) {
      openFileRef(url).catch(() => {});
    } else if (/^(https?:|mailto:)/i.test(url)) {
      shell.openExternal(url);
    } else if (url.startsWith('blob:') || url.startsWith(`${APP_ORIGIN}/`)) {
      return { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true } };
    }
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(`${APP_ORIGIN}/`)) {
      event.preventDefault();
      if (/^https?:/i.test(url)) shell.openExternal(url);
    }
  });

  mainWindow.loadURL(`${APP_ORIGIN}/`);
}

function buildMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        { label: 'Export backup…', click: () => exportBackupDialog().catch((e) => dialog.showErrorBox('Export failed', e.message)) },
        {
          label: 'Import backup…',
          click: async () => {
            try {
              const r = await restoreBackupDialog();
              if (!r.canceled) mainWindow.webContents.reload();
            } catch (e) {
              dialog.showErrorBox('Import failed', e.message);
            }
          },
        },
        { label: 'Open data folder', click: () => shell.openPath(backend.userData) },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Help',
      submenu: [
        { label: `Green Audit Pro ${app.getVersion()}`, enabled: false },
        { label: 'Open data folder', click: () => shell.openPath(backend.userData) },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(() => {
  if (process.platform === 'win32') app.setAppUserModelId('com.greenauditpro.desktop');
  backend = createBackend();
  registerAppProtocol();
  registerIpc();
  buildMenu();

  // Camera and microphone are used by Field Data Collection (photos, QR
  // scans, voice notes). Everything else is denied.
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback, details) => {
    const fromApp = (details?.requestingUrl || '').startsWith(`${APP_ORIGIN}/`);
    callback(fromApp && ['media', 'clipboard-sanitized-write', 'fullscreen'].includes(permission));
  });

  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('before-quit', () => {
  try { backend?.store.flush(); } catch (err) { console.error(err); }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
