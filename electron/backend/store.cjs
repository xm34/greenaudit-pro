'use strict';
// Local JSON document store that mirrors the Base44 entity API
// (list / filter / get / create / update / delete / count ...).
// Each entity lives in its own file: <dataDir>/<Entity>.json

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ENTITY_NAME = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;

function newId() {
  return crypto.randomBytes(12).toString('hex');
}

function getPath(obj, key) {
  if (obj == null) return undefined;
  if (Object.prototype.hasOwnProperty.call(obj, key)) return obj[key];
  return key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

function cmp(a, b) {
  if (a === b) return 0;
  if (a === undefined || a === null) return -1;
  if (b === undefined || b === null) return 1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true });
}

function eq(a, b) {
  if (Array.isArray(a) && !Array.isArray(b)) return a.some((x) => eq(x, b));
  if (a === b) return true;
  if (a == null || b == null) return false;
  if (typeof a === 'object' || typeof b === 'object') return JSON.stringify(a) === JSON.stringify(b);
  return false;
}

function matchCond(value, cond) {
  if (cond === null || typeof cond !== 'object' || Array.isArray(cond)) return eq(value, cond);
  const ops = Object.keys(cond);
  if (!ops.some((k) => k.startsWith('$'))) return eq(value, cond);
  return ops.every((op) => {
    const arg = cond[op];
    switch (op) {
      case '$eq': return eq(value, arg);
      case '$ne': return !eq(value, arg);
      case '$in': return Array.isArray(arg) && arg.some((x) => eq(value, x));
      case '$nin': return !Array.isArray(arg) || !arg.some((x) => eq(value, x));
      case '$gt': return value != null && cmp(value, arg) > 0;
      case '$gte': return value != null && cmp(value, arg) >= 0;
      case '$lt': return value != null && cmp(value, arg) < 0;
      case '$lte': return value != null && cmp(value, arg) <= 0;
      case '$exists': return arg ? value !== undefined && value !== null : value === undefined || value === null;
      case '$regex': {
        try { return new RegExp(arg, cond.$options || '').test(String(value ?? '')); } catch { return false; }
      }
      case '$options': return true;
      case '$all': return Array.isArray(value) && Array.isArray(arg) && arg.every((x) => value.some((v) => eq(v, x)));
      case '$size': return Array.isArray(value) && value.length === arg;
      case '$not': return !matchCond(value, arg);
      default: return false;
    }
  });
}

function matches(doc, query) {
  if (!query || typeof query !== 'object') return true;
  return Object.entries(query).every(([key, cond]) => {
    if (key === '$and') return Array.isArray(cond) && cond.every((q) => matches(doc, q));
    if (key === '$or') return Array.isArray(cond) && cond.some((q) => matches(doc, q));
    if (key === '$nor') return Array.isArray(cond) && !cond.some((q) => matches(doc, q));
    return matchCond(getPath(doc, key), cond);
  });
}

function sortDocs(docs, sort) {
  if (!sort || typeof sort !== 'string') return docs;
  const keys = sort.split(',').map((s) => s.trim()).filter(Boolean).map((s) =>
    s.startsWith('-') ? { key: s.slice(1), dir: -1 } : { key: s.replace(/^\+/, ''), dir: 1 });
  return [...docs].sort((a, b) => {
    for (const { key, dir } of keys) {
      const c = cmp(getPath(a, key), getPath(b, key));
      if (c !== 0) return c * dir;
    }
    return 0;
  });
}

function pick(doc, fields) {
  if (!fields) return doc;
  const list = Array.isArray(fields) ? fields : String(fields).split(',');
  const out = { id: doc.id };
  for (const f of list) {
    const k = f.trim();
    if (k && doc[k] !== undefined) out[k] = doc[k];
  }
  return out;
}

const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

class Store {
  constructor(dataDir, { getUser } = {}) {
    this.dataDir = dataDir;
    this.getUser = getUser || (() => ({ email: 'local@greenaudit.app' }));
    this.cache = new Map();
    this.timers = new Map();
    this.listeners = new Set();
    fs.mkdirSync(dataDir, { recursive: true });
  }

  file(entity) {
    if (!ENTITY_NAME.test(entity)) throw new Error(`Invalid entity name: ${entity}`);
    return path.join(this.dataDir, `${entity}.json`);
  }

  load(entity) {
    if (this.cache.has(entity)) return this.cache.get(entity);
    const file = this.file(entity);
    let docs = [];
    if (fs.existsSync(file)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
        docs = Array.isArray(parsed) ? parsed : [];
      } catch (err) {
        // Keep the unreadable file aside rather than overwriting it.
        const bad = `${file}.corrupt-${Date.now()}`;
        fs.copyFileSync(file, bad);
        console.error(`[store] ${entity}.json was unreadable; copied to ${bad}`, err);
      }
    }
    this.cache.set(entity, docs);
    return docs;
  }

  persist(entity) {
    clearTimeout(this.timers.get(entity));
    this.timers.set(entity, setTimeout(() => this.flushOne(entity), 150));
  }

  flushOne(entity) {
    clearTimeout(this.timers.get(entity));
    this.timers.delete(entity);
    const docs = this.cache.get(entity);
    if (!docs) return;
    const file = this.file(entity);
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(docs, null, 1));
    fs.renameSync(tmp, file);
  }

  flush() {
    for (const entity of [...this.timers.keys()]) this.flushOne(entity);
  }

  emit(entity, type, data) {
    for (const fn of this.listeners) {
      try { fn({ entity, type, id: data?.id, data: clone(data) }); } catch { /* listener errors are not ours */ }
    }
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  entities() {
    return fs.readdirSync(this.dataDir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => f.slice(0, -5))
      .filter((n) => ENTITY_NAME.test(n));
  }

  // ---- Base44-compatible API ----
  filter(entity, query, sort, limit, skip, fields) {
    if (sort && typeof sort === 'object') {
      ({ sort, limit, skip, fields } = sort);
    }
    let docs = this.load(entity).filter((d) => matches(d, query));
    docs = sortDocs(docs, sort);
    const start = Number(skip) || 0;
    docs = limit ? docs.slice(start, start + Number(limit)) : docs.slice(start);
    return clone(docs.map((d) => pick(d, fields)));
  }

  list(entity, sort, limit, skip, fields) {
    return this.filter(entity, null, sort, limit, skip, fields);
  }

  get(entity, id) {
    const doc = this.load(entity).find((d) => d.id === id);
    if (!doc) {
      const err = new Error(`${entity} ${id} not found`);
      err.status = 404;
      throw err;
    }
    return clone(doc);
  }

  count(entity, query) {
    return this.load(entity).filter((d) => matches(d, query)).length;
  }

  create(entity, data) {
    const now = new Date().toISOString();
    const user = this.getUser();
    const doc = {
      ...clone(data || {}),
      id: data?.id && typeof data.id === 'string' ? data.id : newId(),
      created_date: data?.created_date || now,
      updated_date: now,
      created_by: data?.created_by || user.email,
    };
    const docs = this.load(entity);
    if (docs.some((d) => d.id === doc.id)) doc.id = newId();
    docs.push(doc);
    this.persist(entity);
    this.emit(entity, 'create', doc);
    return clone(doc);
  }

  bulkCreate(entity, items) {
    return (items || []).map((item) => this.create(entity, item));
  }

  update(entity, id, data) {
    const docs = this.load(entity);
    const idx = docs.findIndex((d) => d.id === id);
    if (idx < 0) {
      const err = new Error(`${entity} ${id} not found`);
      err.status = 404;
      throw err;
    }
    const patch = clone(data || {});
    delete patch.id;
    delete patch.created_date;
    docs[idx] = { ...docs[idx], ...patch, updated_date: new Date().toISOString() };
    this.persist(entity);
    this.emit(entity, 'update', docs[idx]);
    return clone(docs[idx]);
  }

  updateMany(entity, query, data) {
    const ids = this.load(entity).filter((d) => matches(d, query)).map((d) => d.id);
    return ids.map((id) => this.update(entity, id, data?.$set || data));
  }

  bulkUpdate(entity, items) {
    return (items || []).map(({ id, ...rest }) => this.update(entity, id, rest));
  }

  upsert(entity, records) {
    return (Array.isArray(records) ? records : [records]).map((r) => {
      if (r?.id && this.load(entity).some((d) => d.id === r.id)) return this.update(entity, r.id, r);
      return this.create(entity, r);
    });
  }

  delete(entity, id) {
    const docs = this.load(entity);
    const idx = docs.findIndex((d) => d.id === id);
    if (idx < 0) return { success: false };
    const [removed] = docs.splice(idx, 1);
    this.persist(entity);
    this.emit(entity, 'delete', removed);
    return { success: true };
  }

  deleteMany(entity, query) {
    const docs = this.load(entity);
    const keep = docs.filter((d) => !matches(d, query));
    const removed = docs.length - keep.length;
    this.cache.set(entity, keep);
    this.persist(entity);
    return { success: true, deleted: removed };
  }

  // Replace all records of an entity (used by backup restore).
  replaceAll(entity, docs) {
    this.cache.set(entity, clone(docs || []));
    this.persist(entity);
  }

  exportAll() {
    const out = {};
    for (const name of this.entities()) out[name] = clone(this.load(name));
    return out;
  }
}

module.exports = { Store, matches, sortDocs, newId };
