import { basename } from 'node:path';
import type { SessionData } from '../types.ts';
import { cleanPrompt, firstLine, jsonl, textOf } from './common.ts';

const PATCH_FILE = /\*\*\* (?:Add|Update|Delete) File: ([^\n"\\]+)/g;

/** Parses a Codex rollout (`~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl`). */
export function parseCodex(logPath: string): SessionData | null {
  const s: SessionData = {
    kind: 'codex', id: basename(logPath, '.jsonl').replace(/^rollout-[\dT-]+?-(?=[0-9a-f]{8}-)/, ''), logPath,
    title: '', cwd: '', models: [], started: '', ended: '', prompts: [], touched: [], lastReply: '',
  };
  const messages: NonNullable<SessionData['conversation']> = [];
  s.conversation = messages;
  const touched = new Set<string>();
  const models = new Set<string>();

  for (const r of jsonl(logPath)) {
    if (r.timestamp) {
      if (!s.started) s.started = r.timestamp;
      s.ended = r.timestamp;
    }
    const p = r.payload ?? {};
    if (r.type === 'session_meta') {
      if (p.id) s.id = p.id;
      if (p.cwd) s.cwd = p.cwd;
      if (p.timestamp) s.started = p.timestamp;
      continue;
    }
    if (r.type === 'turn_context' && p.model) models.add(p.model);
    if (r.type === 'world_state') {
      const m = p.state?.collaboration_mode?.model;
      if (m) models.add(m);
    }
    if (r.type === 'response_item' && p.type === 'custom_tool_call' && typeof p.input === 'string') {
      for (const m of p.input.matchAll(PATCH_FILE)) touched.add(m[1].trim());
    }
    if (r.type === 'response_item' && p.type === 'message' && p.role === 'user') {
      const shell = textOf(p.content).match(/^<user_shell_command>\s*<command>([\s\S]*?)<\/command>/);
      if (shell) {
        const text = '$ ' + shell[1].trim();
        s.prompts.push(text);
        messages.push({ role: 'You', text, at: r.timestamp || '' });
      }
    }
    if (r.type !== 'event_msg') continue;
    switch (p.type) {
      case 'thread_settings_applied':
        if (p.thread_settings?.model) models.add(p.thread_settings.model);
        break;
      case 'user_message': {
        const t = cleanPrompt(typeof p.message === 'string' ? p.message : '');
        if (t) {
          s.prompts.push(t);
          messages.push({ role: 'You', text: t, at: r.timestamp || '' });
        }
        break;
      }
      case 'thread_name_updated':
        if (p.thread_name) s.title = p.thread_name;
        break;
      case 'agent_message':
        if (typeof p.message === 'string' && p.message.trim() && (!p.phase || ['commentary','final_answer','final'].includes(p.phase))) {
          s.lastReply = p.message.trim();
          messages.push({ role: 'Codex', text: s.lastReply, at: r.timestamp || '' });
        }
        break;
      case 'task_complete':
        if (p.last_agent_message) {
          s.lastReply = p.last_agent_message;
          const last = messages.at(-1);
          if (last?.role !== 'Codex' || last.text !== s.lastReply) messages.push({ role: 'Codex', text: s.lastReply, at: r.timestamp || '' });
        }
        break;
      case 'item_completed': {
        const it = p.item ?? {};
        if (it.type === 'UserMessage') {
          const t = cleanPrompt(textOf(it.content, ['text', 'Text', 'input_text']));
          const images = (it.content ?? []).filter((c: any) => ['image','local_image','input_image'].includes(c.type))
            .map((c: any) => c.path ? '[Image: ' + c.path + ']' : '[Attached image]');
          const text = [t, ...images].filter(Boolean).join('\n');
          if (text) {
            s.prompts.push(text);
            messages.push({ role: 'You', text, at: r.timestamp || '', id: it.id });
          }
        } else if (it.type === 'FileChange' && it.changes) {
          for (const f of Object.keys(it.changes)) touched.add(f);
        } else if (it.type === 'AgentMessage' && (!it.phase || ['commentary', 'final_answer', 'final'].includes(it.phase))) {
          const t = textOf(it.content, ['Text', 'text', 'output_text']);
          if (t.trim()) {
            s.lastReply = t.trim();
            messages.push({ role: 'Codex', text: s.lastReply, at: r.timestamp || '', id: it.id });
          }
        }
        break;
      }
    }
  }
  if (!s.prompts.length) return null;
  s.models = [...models];
  s.touched = [...touched].sort();
  if (!s.title) s.title = firstLine(s.prompts[0]);
  return s;
}
