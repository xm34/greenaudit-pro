'use strict';
// App settings (API keys, profile). Secrets are encrypted with the OS
// keychain (Windows DPAPI via Electron safeStorage) when available.

const fs = require('fs');
const path = require('path');

const SECRET_KEYS = ['geminiApiKey', 'anthropicApiKey', 'nrelApiKey', 'awsAccessKeyId', 'awsSecretAccessKey'];

const DEFAULTS = {
  userName: 'Energy Auditor',
  userEmail: 'auditor@local',
  companyName: '',
  companyLogo: '',
  aiProvider: 'gemini',
  geminiApiKey: '',
  geminiModel: 'gemini-flash-latest',
  aiModel: 'claude-sonnet-5-5',
  anthropicApiKey: '',
  nrelApiKey: '',
  nrelEmail: '',
  awsAccessKeyId: '',
  awsSecretAccessKey: '',
  awsRegion: '',
  awsS3Bucket: '',
  awsBatchJobQueue: '',
  awsBatchJobDefinition: '',
  pollinationOwner: '',
  pollinationProject: '',
};

// Map of the environment-variable names the analysis functions read
// (Deno.env.get / secrets.get) to settings fields.
const ENV_MAP = {
  ANTHROPIC_API_KEY: 'anthropicApiKey',
  NREL_API_KEY: 'nrelApiKey',
  NREL_EMAIL: 'nrelEmail',
  AWS_ACCESS_KEY_ID: 'awsAccessKeyId',
  AWS_SECRET_ACCESS_KEY: 'awsSecretAccessKey',
  AWS_REGION: 'awsRegion',
  AWS_S3_BUCKET: 'awsS3Bucket',
  AWS_BATCH_JOB_QUEUE: 'awsBatchJobQueue',
  AWS_BATCH_JOB_DEFINITION: 'awsBatchJobDefinition',
  POLLINATION_OWNER: 'pollinationOwner',
  POLLINATION_PROJECT: 'pollinationProject',
};

class Settings {
  constructor(file, safeStorage) {
    this.file = file;
    this.safeStorage = safeStorage;
    this.values = { ...DEFAULTS };
    this.load();
  }

  canEncrypt() {
    try { return !!this.safeStorage && this.safeStorage.isEncryptionAvailable(); } catch { return false; }
  }

  load() {
    if (!fs.existsSync(this.file)) return;
    try {
      const raw = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      // Settings saved before Gemini was added: keep using Claude if a key was set.
      if (!('aiProvider' in raw) && raw.anthropicApiKey) raw.aiProvider = 'anthropic';
      for (const [k, v] of Object.entries(raw)) {
        if (!(k in DEFAULTS)) continue;
        if (SECRET_KEYS.includes(k) && v && typeof v === 'object' && v.enc) {
          try {
            this.values[k] = this.safeStorage.decryptString(Buffer.from(v.enc, 'base64'));
          } catch {
            this.values[k] = '';
          }
        } else {
          this.values[k] = v;
        }
      }
    } catch (err) {
      console.error('[settings] could not read settings file', err);
    }
  }

  save() {
    const out = {};
    for (const [k, v] of Object.entries(this.values)) {
      if (SECRET_KEYS.includes(k) && v && this.canEncrypt()) {
        out[k] = { enc: this.safeStorage.encryptString(String(v)).toString('base64') };
      } else {
        out[k] = v;
      }
    }
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify(out, null, 2));
  }

  get(key) {
    return this.values[key];
  }

  env(name) {
    const key = ENV_MAP[name];
    const v = key ? this.values[key] : undefined;
    return v ? String(v) : undefined;
  }

  // Returned to the UI: secrets are masked, never sent back in full.
  publicView() {
    const view = {};
    for (const [k, v] of Object.entries(this.values)) {
      if (SECRET_KEYS.includes(k)) {
        view[k] = v ? `••••${String(v).slice(-4)}` : '';
        view[`${k}Set`] = !!v;
      } else {
        view[k] = v;
      }
    }
    view.encryptionAvailable = this.canEncrypt();
    return view;
  }

  update(patch) {
    for (const [k, v] of Object.entries(patch || {})) {
      if (!(k in DEFAULTS)) continue;
      // A masked value coming back from the form means "unchanged".
      if (SECRET_KEYS.includes(k) && typeof v === 'string' && v.startsWith('••••')) continue;
      this.values[k] = typeof v === 'string' ? v.trim() : v;
    }
    this.save();
    return this.publicView();
  }

  user() {
    return {
      id: 'local-user',
      email: this.values.userEmail || 'auditor@local',
      full_name: this.values.userName || 'Energy Auditor',
      company_name: this.values.companyName || '',
      company_logo: this.values.companyLogo || '',
      role: 'admin',
    };
  }
}

module.exports = { Settings, ENV_MAP, DEFAULTS };
