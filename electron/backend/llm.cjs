'use strict';
// InvokeLLM replacement using the user's own key: Google Gemini (has a free
// tier) or Anthropic Claude, picked in Settings.

const Anthropic = require('@anthropic-ai/sdk');
const { GeminiClient, DEFAULT_GEMINI_MODEL } = require('./gemini.cjs');

const DEFAULT_MODEL = 'claude-opus-5-5';
const FALLBACK_BETA = 'server-side-fallback-2026-07-01';
const MAX_PAUSE_CONTINUATIONS = 5;

class LLM {
  constructor({ settings, files, fetchImpl }) {
    this.settings = settings;
    this.fetchImpl = fetchImpl;
    this.files = files;
    this._client = null;
    this._key = null;
  }

  provider() {
    return this.settings.get('aiProvider') === 'anthropic' ? 'anthropic' : 'gemini';
  }

  gemini() {
    const key = this.settings.get('geminiApiKey');
    if (!key) {
      const err = new Error('AI features need a Gemini API key (free at aistudio.google.com). Add one in Settings.');
      err.code = 'NO_API_KEY';
      err.status = 400;
      throw err;
    }
    return new GeminiClient({ apiKey: key, model: this.settings.get('geminiModel') || DEFAULT_GEMINI_MODEL, fetchImpl: this.fetchImpl });
  }

  client() {
    const key = this.settings.get('anthropicApiKey');
    if (!key) {
      const err = new Error('AI features need an Anthropic API key. Add one in Settings.');
      err.code = 'NO_API_KEY';
      err.status = 400;
      throw err;
    }
    if (!this._client || this._key !== key) {
      this._client = new Anthropic({ apiKey: key });
      this._key = key;
    }
    return this._client;
  }

  model() {
    return this.settings.get('aiModel') || DEFAULT_MODEL;
  }

  currentModel() {
    return this.provider() === 'gemini' ? (this.settings.get('geminiModel') || DEFAULT_GEMINI_MODEL) : this.model();
  }

  async fileBlocks(fileUrls) {
    const blocks = [];
    for (const ref of fileUrls || []) {
      if (!ref) continue;
      const { bytes, type, name } = await this.files.read(ref);
      if (type === 'application/pdf') {
        blocks.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: bytes.toString('base64') }, title: name });
      } else if (/^image\/(png|jpeg|gif|webp)$/.test(type)) {
        blocks.push({ type: 'image', source: { type: 'base64', media_type: type, data: bytes.toString('base64') } });
      } else if (/^text\/|json|xml|csv/.test(type) || /\.(csv|txt|epw|idf|json)$/i.test(name)) {
        blocks.push({ type: 'text', text: `<file name="${name}">\n${bytes.toString('utf8')}\n</file>` });
      } else {
        throw new Error(`The AI can't read ${name} (${type}). Use a PDF, image, CSV or text file.`);
      }
    }
    return blocks;
  }

  // Run one request, keeping the server-side refusal fallback on when the
  // account supports it, and resuming web-search turns that pause.
  async run({ system, messages, tools, maxTokens = 32000, json = false }) {
    if (this.provider() === 'gemini') {
      const msg = await this.gemini().run({ system, messages, tools, maxTokens, json });
      if (msg.stop_reason === 'refusal') throw new Error('The AI declined this request.');
      return msg;
    }
    const client = this.client();
    const base = {
      model: this.model(),
      max_tokens: maxTokens,
      ...(system ? { system } : {}),
      ...(tools && tools.length ? { tools } : {}),
    };
    const convo = [...messages];
    let useFallback = true;
    for (let i = 0; i <= MAX_PAUSE_CONTINUATIONS; i += 1) {
      let msg;
      try {
        msg = useFallback
          ? await client.beta.messages.stream({ ...base, messages: convo, betas: [FALLBACK_BETA], fallbacks: 'default' }).finalMessage()
          : await client.messages.stream({ ...base, messages: convo }).finalMessage();
      } catch (err) {
        if (useFallback && err instanceof Anthropic.BadRequestError && /fallback/i.test(err.message || '')) {
          useFallback = false;
          i -= 1;
          continue;
        }
        throw friendlyError(err);
      }
      if (msg.stop_reason === 'refusal') {
        throw new Error('The AI declined this request.');
      }
      if (msg.stop_reason === 'pause_turn') {
        convo.push({ role: 'assistant', content: msg.content });
        continue;
      }
      return msg;
    }
    throw new Error('The AI did not finish its answer. Please try again.');
  }

  async invoke(params = {}) {
    const { prompt, response_json_schema: schema, file_urls: fileUrls, add_context_from_internet: web } = params;
    const content = [...(await this.fileBlocks(Array.isArray(fileUrls) ? fileUrls : fileUrls ? [fileUrls] : []))];
    content.push({ type: 'text', text: String(prompt || '') });

    let system = 'You are an expert building energy auditor and engineer working inside the Green Audit Pro desktop app. Be accurate and practical. Use US customary units unless asked otherwise.';
    if (schema) {
      system += `\n\nReply with a single JSON value that matches this JSON Schema, and nothing else (no prose, no code fences):\n${JSON.stringify(schema)}`;
    }
    const tools = web ? [{ type: 'web_search_20260318', name: 'web_search', max_uses: 5 }] : undefined;

    const msg = await this.run({ system, messages: [{ role: 'user', content }], tools, json: !!schema });
    const text = textOf(msg);
    if (!schema) return text;

    try {
      return parseJson(text);
    } catch {
      // One repair pass: ask the model to restate its answer as clean JSON.
      const fix = await this.run({
        system: `Convert the user's text into a single JSON value matching this JSON Schema. Output only the JSON.\n${JSON.stringify(schema)}`,
        messages: [{ role: 'user', content: text || 'No answer was produced.' }],
        maxTokens: 16000,
        json: true,
      });
      return parseJson(textOf(fix));
    }
  }

  async extract({ file_url: fileUrl, json_schema: schema }) {
    try {
      const output = await this.invoke({
        prompt: 'Extract the data from the attached file. Use null for anything that is not present.',
        file_urls: [fileUrl],
        response_json_schema: schema || { type: 'object' },
      });
      return { status: 'success', output };
    } catch (err) {
      return { status: 'error', details: err.message, output: null };
    }
  }
}

function textOf(msg) {
  // With web search, the final answer is the text after the last tool result.
  const blocks = msg.content || [];
  let start = 0;
  blocks.forEach((b, i) => { if (/tool_result$/.test(b.type)) start = i + 1; });
  const tail = blocks.slice(start).filter((b) => b.type === 'text').map((b) => b.text).join('');
  return tail || blocks.filter((b) => b.type === 'text').map((b) => b.text).join('');
}

function parseJson(text) {
  const t = String(text || '').trim();
  try { return JSON.parse(t); } catch { /* try harder below */ }
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(t);
  if (fenced) { try { return JSON.parse(fenced[1]); } catch { /* keep going */ } }
  const firstObj = t.indexOf('{');
  const firstArr = t.indexOf('[');
  const start = firstArr >= 0 && (firstObj < 0 || firstArr < firstObj) ? firstArr : firstObj;
  const end = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
  if (start >= 0 && end > start) return JSON.parse(t.slice(start, end + 1));
  throw new Error('The AI response was not valid JSON.');
}

function friendlyError(err) {
  if (err instanceof Anthropic.AuthenticationError) return Object.assign(new Error('Your Anthropic API key was rejected. Check it in Settings.'), { status: 401 });
  if (err instanceof Anthropic.PermissionDeniedError) return Object.assign(new Error('Your Anthropic API key does not have access to this model. Pick another model in Settings.'), { status: 403 });
  if (err instanceof Anthropic.NotFoundError) return Object.assign(new Error('The AI model in Settings was not found. Pick another model.'), { status: 404 });
  if (err instanceof Anthropic.RateLimitError) return Object.assign(new Error('The AI service is rate limiting requests. Wait a minute and try again.'), { status: 429 });
  if (err instanceof Anthropic.APIConnectionError) return Object.assign(new Error('Could not reach the AI service. Check your internet connection.'), { status: 503 });
  if (err instanceof Anthropic.APIError) return Object.assign(new Error(`AI service error: ${err.message}`), { status: err.status || 500 });
  return err;
}

module.exports = { LLM, parseJson, textOf, DEFAULT_MODEL };
