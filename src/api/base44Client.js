// Local client for the Green Audit Pro desktop app.
//
// It keeps the same shape as the Base44 SDK client the app was written
// against (base44.entities.X.list(), base44.functions.invoke(), ...), but
// every call goes to the desktop app's own backend over a secure bridge
// instead of to Base44's servers. All data stays on this computer.

const bridge = typeof window !== 'undefined' ? window.greenaudit : undefined;

export const isDesktop = !!bridge;

class LocalApiError extends Error {
  constructor({ message, status, data, code }) {
    super(message || 'Request failed');
    this.name = 'LocalApiError';
    this.status = status;
    this.data = data;
    this.code = code;
    // Callers written for the SDK read error.response.status / .data
    this.response = { status, data };
  }
}

async function call(method, ...args) {
  if (!bridge) {
    throw new LocalApiError({
      message: 'Green Audit Pro must be run as the desktop app. Start it with "npm run desktop".',
      status: 503,
    });
  }
  const result = await bridge.call(method, ...args);
  if (result && result.__error) throw new LocalApiError(result);
  return result;
}

// File/Blob values can't cross the bridge directly; send their bytes.
async function serializeFile(file) {
  if (!file || typeof file.arrayBuffer !== 'function') return file;
  return {
    name: file.name || 'file',
    type: file.type || 'application/octet-stream',
    data: new Uint8Array(await file.arrayBuffer()),
  };
}

const ENTITY_METHODS = ['list', 'filter', 'get', 'create', 'bulkCreate', 'update', 'updateMany', 'bulkUpdate', 'upsert', 'delete', 'deleteMany', 'count'];

const entityCache = new Map();
function entity(name) {
  if (!entityCache.has(name)) {
    const api = {};
    for (const m of ENTITY_METHODS) api[m] = (...args) => call(`entities.${m}`, name, ...args);
    api.subscribe = (callback) => {
      if (!bridge) return () => {};
      return bridge.on('entity', (evt) => {
        if (evt.entity === name) callback(evt);
      });
    };
    entityCache.set(name, api);
  }
  return entityCache.get(name);
}

const entities = new Proxy({}, {
  get: (_t, name) => (typeof name === 'string' ? entity(name) : undefined),
});

const Core = {
  InvokeLLM: (params) => call('core.InvokeLLM', params),
  UploadFile: async ({ file }) => call('core.UploadFile', { file: await serializeFile(file) }),
  UploadPrivateFile: async ({ file }) => call('core.UploadPrivateFile', { file: await serializeFile(file) }),
  CreateFileSignedUrl: (params) => call('core.CreateFileSignedUrl', params),
  ExtractDataFromUploadedFile: (params) => call('core.ExtractDataFromUploadedFile', params),
  GenerateImage: (params) => call('core.GenerateImage', params),
  SendEmail: (params) => call('core.SendEmail', params),
  SendSMS: (params) => call('core.SendSMS', params),
};

const agents = {
  listConversations: (params) => call('agents.listConversations', params),
  getConversation: (id) => call('agents.getConversation', id),
  createConversation: (params) => call('agents.createConversation', params),
  addMessage: (conversation, message) =>
    call('agents.addMessage', typeof conversation === 'string' ? conversation : conversation?.id, message),
  subscribeToConversation: (id, callback) => {
    if (!bridge) return () => {};
    return bridge.on('conversation', (conv) => {
      if (conv.id === id) callback(conv);
    });
  },
  getWhatsAppConnectURL: () => null,
};

export const base44 = {
  entities,
  functions: {
    invoke: (name, payload) => call('functions.invoke', name, payload),
  },
  integrations: { Core },
  agents,
  auth: {
    me: () => call('auth.me'),
    updateMe: (data) => call('auth.updateMe', data),
    isAuthenticated: async () => true,
    // There is no sign-in in the desktop app.
    logout: () => {},
    redirectToLogin: () => {},
  },
  appLogs: {
    logUserInApp: async () => {},
  },
};

// Desktop-only helpers used by the Settings page.
export const desktop = {
  getSettings: () => call('settings.get'),
  updateSettings: (patch) => call('settings.update', patch),
  testAi: () => call('settings.testAi'),
  info: () => call('app.info'),
  openDataFolder: () => call('app.openDataFolder'),
  openFile: (ref) => call('app.openFile', ref),
  savePdf: (html, name) => call('report.savePdf', { html, name }),
  exportBackup: () => call('backup.export'),
  restoreBackup: () => call('backup.restore'),
  importFromCloud: (url) => call('backup.importCloud', url),
};
