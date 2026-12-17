'use strict';
// Local file storage that stands in for Base44 UploadFile / UploadPrivateFile.
// Files are kept in <filesDir>/<id>/<name> and addressed as
//   app://local/files/<id>/<name>   (file_url, usable directly in the UI)
//   private://<id>/<name>           (file_uri, turned into a URL on request)

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const URL_PREFIX = 'app://local/files/';
const PRIVATE_PREFIX = 'private://';

const MIME = {
  '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.csv': 'text/csv',
  '.txt': 'text/plain', '.json': 'application/json', '.html': 'text/html', '.htm': 'text/html',
  '.epw': 'text/plain', '.idf': 'text/plain', '.xml': 'application/xml',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.xls': 'application/vnd.ms-excel', '.webm': 'audio/webm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
  '.m4a': 'audio/mp4', '.mp4': 'video/mp4',
};

function safeName(name) {
  const base = path.basename(String(name || 'file')).replace(/[^\w.\- ()]+/g, '_').slice(0, 120);
  return base || 'file';
}

function mimeFor(name, fallback) {
  return MIME[path.extname(name).toLowerCase()] || fallback || 'application/octet-stream';
}

class Files {
  constructor(dir) {
    this.dir = dir;
    fs.mkdirSync(dir, { recursive: true });
  }

  save(bytes, name, type) {
    const id = crypto.randomBytes(10).toString('hex');
    const fname = safeName(name);
    const folder = path.join(this.dir, id);
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, fname), Buffer.from(bytes));
    const rel = `${id}/${encodeURIComponent(fname)}`;
    return { id, name: fname, type: type || mimeFor(fname), file_url: URL_PREFIX + rel, file_uri: PRIVATE_PREFIX + rel };
  }

  // Map a file_url / file_uri back to a path on disk, or null if it is not ours.
  resolve(ref) {
    if (typeof ref !== 'string') return null;
    let rel = null;
    if (ref.startsWith(URL_PREFIX)) rel = ref.slice(URL_PREFIX.length);
    else if (ref.startsWith(PRIVATE_PREFIX)) rel = ref.slice(PRIVATE_PREFIX.length);
    if (!rel) return null;
    rel = rel.split(/[?#]/)[0];
    const [id, ...rest] = rel.split('/');
    if (!/^[a-f0-9]{20}$/.test(id) || rest.length !== 1) return null;
    const fname = safeName(decodeURIComponent(rest[0]));
    const full = path.join(this.dir, id, fname);
    if (!full.startsWith(this.dir + path.sep)) return null;
    return fs.existsSync(full) ? full : null;
  }

  signedUrl(uri) {
    if (typeof uri === 'string' && uri.startsWith(PRIVATE_PREFIX)) return URL_PREFIX + uri.slice(PRIVATE_PREFIX.length);
    return uri;
  }

  // Read any file reference: local app/private refs, data: URLs or http(s).
  async read(ref) {
    const local = this.resolve(ref);
    if (local) {
      return { bytes: fs.readFileSync(local), type: mimeFor(local), name: path.basename(local) };
    }
    if (typeof ref === 'string' && ref.startsWith('data:')) {
      const m = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(ref);
      if (!m) throw new Error('Invalid data URL');
      const bytes = m[2] ? Buffer.from(m[3], 'base64') : Buffer.from(decodeURIComponent(m[3]));
      return { bytes, type: m[1] || 'application/octet-stream', name: 'file' };
    }
    if (typeof ref === 'string' && /^https?:\/\//i.test(ref)) {
      const res = await fetch(ref);
      if (!res.ok) throw new Error(`Could not download ${ref}: HTTP ${res.status}`);
      const bytes = Buffer.from(await res.arrayBuffer());
      const name = safeName(new URL(ref).pathname.split('/').pop() || 'file');
      const type = (res.headers.get('content-type') || '').split(';')[0] || mimeFor(name);
      return { bytes, type, name };
    }
    throw new Error(`File not found: ${ref}`);
  }
}

module.exports = { Files, mimeFor, URL_PREFIX, PRIVATE_PREFIX };
