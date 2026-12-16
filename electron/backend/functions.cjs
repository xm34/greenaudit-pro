'use strict';
// Runs the Base44 backend functions locally. Each function was bundled to
// CommonJS by scripts/build-functions.mjs; it registers its handler through
// Deno.serve() (or `export default`), which we capture here.

const fs = require('fs');
const path = require('path');

class FunctionRuntime {
  constructor({ dir, env, client, files }) {
    this.dir = dir;
    this.handlers = new Map();
    this.loading = null;
    this.files = files;
    this.client = client;
    const runtime = this;
    globalThis.__GREENAUDIT_RUNTIME__ = { client, env };
    globalThis.Deno = {
      env: { get: (n) => env(n) },
      serve(a, b) {
        const handler = typeof a === 'function' ? a : (a && a.handler) || b;
        if (runtime.loading && typeof handler === 'function') runtime.handlers.set(runtime.loading, handler);
        return { finished: Promise.resolve(), shutdown: async () => {} };
      },
    };
    this.installFetchForLocalFiles();
  }

  // Functions fetch() uploaded files by URL; make app://local/files URLs work.
  installFetchForLocalFiles() {
    const files = this.files;
    const realFetch = globalThis.fetch;
    if (realFetch.__greenaudit) return;
    const wrapped = async (input, init) => {
      const url = typeof input === 'string' ? input : input?.url;
      if (typeof url === 'string' && (url.startsWith('app://') || url.startsWith('private://'))) {
        const p = files.resolve(url);
        if (!p) return new Response('Not found', { status: 404 });
        return new Response(fs.readFileSync(p), { status: 200 });
      }
      return realFetch(input, init);
    };
    wrapped.__greenaudit = true;
    globalThis.fetch = wrapped;
  }

  names() {
    const idx = path.join(this.dir, 'index.json');
    return fs.existsSync(idx) ? JSON.parse(fs.readFileSync(idx, 'utf8')) : [];
  }

  load(name) {
    if (this.handlers.has(name)) return this.handlers.get(name);
    if (!/^[A-Za-z0-9_]+$/.test(name) || !this.names().includes(name)) {
      throw Object.assign(new Error(`Unknown function: ${name}`), { status: 404 });
    }
    this.loading = name;
    try {
      const mod = require(path.join(this.dir, `${name}.cjs`));
      const def = mod && (mod.default || (typeof mod === 'function' ? mod : null));
      if (!this.handlers.has(name) && typeof def === 'function') this.handlers.set(name, def);
    } finally {
      this.loading = null;
    }
    const h = this.handlers.get(name);
    if (!h) throw new Error(`Function ${name} did not register a handler`);
    return h;
  }

  // Mirrors base44.functions.invoke(): resolves to { data, status } and
  // rejects with { status, data, message } on HTTP errors, like axios.
  async invoke(name, payload) {
    const handler = this.load(name);
    const req = new Request(`http://greenaudit.local/functions/${name}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload ?? {}),
    });
    const res = await handler(req);
    const text = res ? await res.text() : '';
    let data = text;
    const type = res?.headers?.get('content-type') || '';
    if (type.includes('json') || /^[\s]*[[{]/.test(text)) {
      try { data = JSON.parse(text); } catch { /* leave as text */ }
    }
    const status = res?.status ?? 200;
    if (status >= 400) {
      const message = (data && typeof data === 'object' && (data.error || data.message)) || `Function ${name} failed (${status})`;
      throw Object.assign(new Error(typeof message === 'string' ? message : JSON.stringify(message)), { status, data, response: { status, data } });
    }
    return { data, status, headers: Object.fromEntries(res?.headers?.entries?.() || []) };
  }
}

module.exports = { FunctionRuntime };
