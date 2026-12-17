'use strict';
// Google Gemini provider. Takes requests in the same shape the rest of the
// backend already uses for Claude (system + messages with content blocks +
// tools) and returns an Anthropic-shaped message, so llm.cjs and agents.cjs
// don't need to know which provider answered.
//
// Gemini has a free tier (with daily limits), which is why it's offered.

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const DEFAULT_GEMINI_MODEL = 'gemini-flash-latest';
const MAX_OUTPUT_TOKENS = 65536;

function isServerSearchTool(t) {
  return t && typeof t.type === 'string' && t.type.startsWith('web_search');
}

// Anthropic tool definitions -> Gemini tools array.
function toGeminiTools(tools) {
  const list = tools || [];
  const functions = list
    .filter((t) => !isServerSearchTool(t) && t.name && t.input_schema)
    .map((t) => ({ name: t.name, description: t.description || '', parametersJsonSchema: t.input_schema }));
  const wantsSearch = list.some(isServerSearchTool);
  if (functions.length) {
    // Built-in search and function calling together isn't supported on every
    // Gemini model, so function tools win and search is left out.
    return [{ functionDeclarations: functions }];
  }
  if (wantsSearch) return [{ googleSearch: {} }];
  return undefined;
}

// Anthropic messages -> Gemini contents.
function toGeminiContents(messages) {
  const toolNames = new Map(); // tool_use_id -> function name
  const contents = [];
  for (const m of messages || []) {
    const role = m.role === 'assistant' ? 'model' : 'user';
    const blocks = typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : (m.content || []);
    const parts = [];
    for (const b of blocks) {
      switch (b.type) {
        case 'text':
          if (b.text) parts.push(b.thoughtSignature ? { text: b.text, thoughtSignature: b.thoughtSignature } : { text: b.text });
          break;
        case 'image':
        case 'document':
          if (b.source?.type === 'base64') parts.push({ inlineData: { mimeType: b.source.media_type, data: b.source.data } });
          break;
        case 'tool_use': {
          toolNames.set(b.id, b.name);
          const part = { functionCall: { name: b.name, args: b.input || {} } };
          if (b.thoughtSignature) part.thoughtSignature = b.thoughtSignature;
          parts.push(part);
          break;
        }
        case 'tool_result': {
          const raw = typeof b.content === 'string'
            ? b.content
            : (b.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
          let value;
          try { value = JSON.parse(raw); } catch { value = raw; }
          const response = b.is_error ? { error: String(raw) } : { result: value };
          parts.push({ functionResponse: { name: toolNames.get(b.tool_use_id) || 'tool', response } });
          break;
        }
        default:
          // Claude-only blocks (server tool calls, search results, thinking) have no Gemini form.
          break;
      }
    }
    if (parts.length) contents.push({ role, parts });
  }
  return contents;
}

// Gemini response -> Anthropic-shaped message.
function fromGeminiResponse(data) {
  if (data?.promptFeedback?.blockReason) {
    return { content: [], stop_reason: 'refusal' };
  }
  const cand = (data?.candidates || [])[0];
  if (!cand) return { content: [], stop_reason: 'refusal' };
  const content = [];
  let calls = 0;
  for (const p of cand.content?.parts || []) {
    if (p.thought) continue;
    if (p.functionCall) {
      calls += 1;
      content.push({
        type: 'tool_use',
        id: p.functionCall.id || `call_${Date.now().toString(36)}_${calls}`,
        name: p.functionCall.name,
        input: p.functionCall.args || {},
        ...(p.thoughtSignature ? { thoughtSignature: p.thoughtSignature } : {}),
      });
    } else if (typeof p.text === 'string') {
      content.push({ type: 'text', text: p.text, ...(p.thoughtSignature ? { thoughtSignature: p.thoughtSignature } : {}) });
    }
  }
  let stop = 'end_turn';
  if (calls) stop = 'tool_use';
  else if (['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII', 'RECITATION'].includes(cand.finishReason)) stop = 'refusal';
  else if (cand.finishReason === 'MAX_TOKENS') stop = 'max_tokens';
  return { content, stop_reason: stop };
}

function friendlyGeminiError(status, body) {
  const msg = body?.error?.message || '';
  const reason = JSON.stringify(body?.error?.details || '');
  let text;
  if (status === 400 && /API_KEY_INVALID|API key not valid/i.test(msg + reason)) text = 'Your Gemini API key was rejected. Check it in Settings.';
  else if (status === 401 || status === 403) text = 'Your Gemini API key was rejected or does not have access. Check it in Settings.';
  else if (status === 404) text = 'The Gemini model in Settings was not found. Pick another model.';
  else if (status === 429) text = "You've hit Gemini's free-tier limit. Wait a minute, or try again tomorrow if the daily limit is used up.";
  else text = `AI service error (Gemini ${status}): ${msg || 'unknown error'}`;
  return Object.assign(new Error(text), { status });
}

class GeminiClient {
  constructor({ apiKey, model, fetchImpl }) {
    this.apiKey = apiKey;
    this.model = model || DEFAULT_GEMINI_MODEL;
    this.fetch = fetchImpl || globalThis.fetch;
  }

  async run({ system, messages, tools, maxTokens = 32000, json = false }) {
    const geminiTools = toGeminiTools(tools);
    const body = {
      contents: toGeminiContents(messages),
      generationConfig: {
        maxOutputTokens: Math.min(maxTokens, MAX_OUTPUT_TOKENS),
        ...(json && !geminiTools ? { responseMimeType: 'application/json' } : {}),
      },
      ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
      ...(geminiTools ? { tools: geminiTools } : {}),
    };
    const url = `${API_BASE}/models/${encodeURIComponent(this.model)}:generateContent`;
    let res;
    try {
      res = await this.fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': this.apiKey },
        body: JSON.stringify(body),
      });
    } catch {
      throw Object.assign(new Error('Could not reach the AI service. Check your internet connection.'), { status: 503 });
    }
    let data = null;
    try { data = await res.json(); } catch { /* handled below */ }
    if (!res.ok) throw friendlyGeminiError(res.status, data);
    return fromGeminiResponse(data);
  }
}

module.exports = { GeminiClient, DEFAULT_GEMINI_MODEL, toGeminiContents, toGeminiTools, fromGeminiResponse };
