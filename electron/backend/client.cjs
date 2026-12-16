'use strict';
// Builds an object with the same shape as the Base44 SDK client, backed by
// the local store. The analysis functions receive this from
// createClientFromRequest(), and the agent uses it for its tools.

async function toBytes(file) {
  if (!file) throw new Error('No file given');
  if (Buffer.isBuffer(file)) return { bytes: file, name: 'file', type: undefined };
  if (file.data && (file.data instanceof Uint8Array || file.data instanceof ArrayBuffer)) {
    return { bytes: Buffer.from(file.data), name: file.name, type: file.type };
  }
  if (typeof file.arrayBuffer === 'function') {
    return { bytes: Buffer.from(await file.arrayBuffer()), name: file.name || 'file', type: file.type };
  }
  if (typeof file === 'string') return { bytes: Buffer.from(file), name: 'file.txt', type: 'text/plain' };
  throw new Error('Unsupported file value');
}

function makeCore({ files, llm }) {
  return {
    async InvokeLLM(params) { return llm.invoke(params); },
    async UploadFile({ file }) {
      const { bytes, name, type } = await toBytes(file);
      const saved = files.save(bytes, name, type);
      return { file_url: saved.file_url };
    },
    async UploadPrivateFile({ file }) {
      const { bytes, name, type } = await toBytes(file);
      const saved = files.save(bytes, name, type);
      return { file_uri: saved.file_uri };
    },
    async CreateFileSignedUrl({ file_uri: uri }) {
      if (!files.resolve(uri)) throw Object.assign(new Error('File not found'), { status: 404 });
      return { signed_url: files.signedUrl(uri) };
    },
    async ExtractDataFromUploadedFile(params) { return llm.extract(params); },
    async GenerateImage() {
      throw Object.assign(new Error('Image generation is not available in the desktop app.'), { status: 501 });
    },
    async SendEmail() {
      throw Object.assign(new Error('Sending email is not available in the desktop app. Export the report and email it yourself.'), { status: 501 });
    },
    async SendSMS() {
      throw Object.assign(new Error('Sending text messages is not available in the desktop app.'), { status: 501 });
    },
  };
}

function makeEntities(store) {
  return new Proxy({}, {
    get(_t, entity) {
      if (typeof entity !== 'string') return undefined;
      return {
        list: async (...a) => store.list(entity, ...a),
        filter: async (...a) => store.filter(entity, ...a),
        get: async (id) => store.get(entity, id),
        create: async (d) => store.create(entity, d),
        bulkCreate: async (d) => store.bulkCreate(entity, d),
        update: async (id, d) => store.update(entity, id, d),
        updateMany: async (q, d) => store.updateMany(entity, q, d),
        bulkUpdate: async (d) => store.bulkUpdate(entity, d),
        upsert: async (r) => store.upsert(entity, r),
        delete: async (id) => store.delete(entity, id),
        deleteMany: async (q) => store.deleteMany(entity, q),
        count: async (q) => store.count(entity, q),
      };
    },
  });
}

function makeServerClient({ store, files, llm, settings, invokeFunction }) {
  const client = {
    auth: {
      me: async () => settings.user(),
      isAuthenticated: async () => true,
      updateMe: async (data) => {
        settings.update({ userName: data?.full_name ?? settings.get('userName') });
        return settings.user();
      },
    },
    entities: makeEntities(store),
    integrations: { Core: makeCore({ files, llm }) },
    functions: { invoke: (name, payload) => invokeFunction(name, payload) },
  };
  client.asServiceRole = client;
  return client;
}

module.exports = { makeServerClient, makeCore, makeEntities, toBytes };
