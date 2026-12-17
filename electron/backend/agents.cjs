'use strict';
// Local replacement for Base44 agents (the Energy Assistant chat).
// Conversations are stored in the local store; replies come from Claude with
// read/write tools over the app's own data, as configured in base44/agents.

const fs = require('fs');
const path = require('path');
const { textOf } = require('./llm.cjs');

const CONVERSATIONS = 'AgentConversation';
const MAX_TOOL_ROUNDS = 8;

const APP_GUIDE = `The app's pages (left sidebar): Dashboard (overview), Projects (all audits), New Audit (step-by-step audit wizard: basic info, building details, energy data, HVAC, lighting, envelope, equipment, code compliance, solar, financial assumptions, review), Envelope Analysis, M&V Tracking (measurement & verification plans), Reports, Energy Assistant (this chat), Settings (API keys, backups, data import). From a project you can open Audit Details, Project Analysis, Recommendations, Audit Report, Edit Systems and Field Data Collection.`;

class Agents {
  constructor({ store, llm, agentsDir, onUpdate }) {
    this.store = store;
    this.llm = llm;
    this.agentsDir = agentsDir;
    this.onUpdate = onUpdate || (() => {});
    this.configs = new Map();
  }

  config(name) {
    if (this.configs.has(name)) return this.configs.get(name);
    if (!/^[A-Za-z0-9_]+$/.test(name)) throw new Error(`Unknown agent: ${name}`);
    const file = path.join(this.agentsDir, `${name}.jsonc`);
    if (!fs.existsSync(file)) throw new Error(`Unknown agent: ${name}`);
    const raw = fs.readFileSync(file, 'utf8').replace(/^\s*\/\/.*$/gm, '');
    const cfg = JSON.parse(raw);
    this.configs.set(name, cfg);
    return cfg;
  }

  view(conv) {
    if (!conv) return conv;
    const { api_messages: _hidden, ...rest } = conv;
    return rest;
  }

  listConversations({ agent_name: agentName } = {}) {
    const q = agentName ? { agent_name: agentName } : null;
    return this.store.filter(CONVERSATIONS, q, '-updated_date').map((c) => this.view(c));
  }

  getConversation(id) {
    return this.view(this.store.get(CONVERSATIONS, id));
  }

  createConversation({ agent_name: agentName, metadata } = {}) {
    this.config(agentName);
    return this.view(this.store.create(CONVERSATIONS, { agent_name: agentName, metadata: metadata || {}, messages: [], api_messages: [] }));
  }

  tools(cfg) {
    const tools = [];
    const byOp = { read: [], create: [], update: [] };
    for (const t of cfg.tool_configs || []) {
      for (const op of t.allowed_operations || []) if (byOp[op]) byOp[op].push(t.entity_name);
    }
    if (byOp.read.length) {
      tools.push({
        name: 'list_records',
        description: 'List or search records of one entity in the local Green Audit Pro database. Returns at most `limit` records (default 20). Use `query` for exact-match filters, e.g. {"status":"completed"}.',
        input_schema: {
          type: 'object',
          properties: {
            entity: { type: 'string', enum: byOp.read },
            query: { type: 'object', description: 'Field filters (MongoDB-style, supports $in, $gte, $lte, $regex).' },
            sort: { type: 'string', description: 'Field to sort by; prefix with - for descending, e.g. -created_date.' },
            limit: { type: 'integer', minimum: 1, maximum: 100 },
          },
          required: ['entity'],
        },
      });
      tools.push({
        name: 'get_record',
        description: 'Fetch one record by id.',
        input_schema: { type: 'object', properties: { entity: { type: 'string', enum: byOp.read }, id: { type: 'string' } }, required: ['entity', 'id'] },
      });
    }
    if (byOp.create.length) {
      tools.push({
        name: 'create_record',
        description: 'Create a record. Only do this when the user asked for it.',
        input_schema: { type: 'object', properties: { entity: { type: 'string', enum: byOp.create }, data: { type: 'object' } }, required: ['entity', 'data'] },
      });
    }
    if (byOp.update.length) {
      tools.push({
        name: 'update_record',
        description: 'Update fields of a record. Only do this when the user asked for it.',
        input_schema: { type: 'object', properties: { entity: { type: 'string', enum: byOp.update }, id: { type: 'string' }, data: { type: 'object' } }, required: ['entity', 'id', 'data'] },
      });
    }
    tools.push({ type: 'web_search_20260318', name: 'web_search', max_uses: 3 });
    return { tools, allowed: byOp };
  }

  runTool(name, input, allowed) {
    const entity = input?.entity;
    const need = { list_records: 'read', get_record: 'read', create_record: 'create', update_record: 'update' }[name];
    if (!need || !allowed[need].includes(entity)) throw new Error(`${name} is not allowed on ${entity}`);
    switch (name) {
      case 'list_records': {
        const limit = Math.min(Number(input.limit) || 20, 100);
        return this.store.filter(entity, input.query || null, input.sort || '-updated_date', limit);
      }
      case 'get_record': return this.store.get(entity, input.id);
      case 'create_record': return this.store.create(entity, input.data || {});
      case 'update_record': return this.store.update(entity, input.id, input.data || {});
      default: throw new Error(`Unknown tool ${name}`);
    }
  }

  save(id, patch) {
    const conv = this.store.update(CONVERSATIONS, id, patch);
    this.onUpdate(id, this.view(conv));
    return conv;
  }

  async addMessage(conversation, message) {
    const id = typeof conversation === 'string' ? conversation : conversation?.id;
    const conv = this.store.get(CONVERSATIONS, id);
    const cfg = this.config(conv.agent_name);
    const text = String(message?.content || '').trim();
    if (!text) return this.view(conv);

    const messages = [...(conv.messages || []), { role: 'user', content: text, created_date: new Date().toISOString() }];
    const api = [...(conv.api_messages || []), { role: 'user', content: text }];
    this.save(id, { messages: [...messages, { role: 'assistant', content: '', status: 'thinking' }] });

    let reply;
    try {
      const { tools, allowed } = this.tools(cfg);
      const system = `${cfg.instructions}\n\n${APP_GUIDE}\n\nToday is ${new Date().toDateString()}. All data is stored locally on this computer.`;
      for (let round = 0; ; round += 1) {
        const msg = await this.llm.run({ system, messages: api, tools, maxTokens: 16000 });
        api.push({ role: 'assistant', content: msg.content });
        const uses = msg.content.filter((b) => b.type === 'tool_use');
        if (msg.stop_reason !== 'tool_use' || !uses.length || round >= MAX_TOOL_ROUNDS) {
          reply = textOf(msg) || 'Done.';
          break;
        }
        const results = uses.map((u) => {
          try {
            return { type: 'tool_result', tool_use_id: u.id, content: JSON.stringify(this.runTool(u.name, u.input, allowed)).slice(0, 100000) };
          } catch (err) {
            return { type: 'tool_result', tool_use_id: u.id, content: String(err.message || err), is_error: true };
          }
        });
        api.push({ role: 'user', content: results });
      }
    } catch (err) {
      reply = `Sorry, I couldn't answer that: ${err.message}`;
      // Drop the failed user turn from the model history so the next try starts clean.
      api.length = (conv.api_messages || []).length;
    }

    const final = [...messages, { role: 'assistant', content: reply, created_date: new Date().toISOString() }];
    return this.view(this.save(id, { messages: final, api_messages: api }));
  }
}

module.exports = { Agents, CONVERSATIONS };
