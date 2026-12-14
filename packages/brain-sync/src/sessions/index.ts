import { dirname, join, basename } from 'node:path';
import { statSync } from 'node:fs';
import type { Config, SessionSource } from '../config.ts';
import type { State } from '../state.ts';
import type { SessionData } from '../types.ts';
import { parseClaude } from './claude.ts';
import { parseCodex } from './codex.ts';
import { findJsonl } from './common.ts';
import { parseOmp } from './omp.ts';

const ADAPTERS: Record<SessionSource['kind'], { depth: number; parse: (p: string) => SessionData | null }> = {
  // Claude: <slug>/<session>.jsonl only — deeper files are subagent transcripts.
  claude: { depth: 2, parse: parseClaude },
  codex: { depth: 5, parse: parseCodex },
  omp: { depth: 2, parse: parseOmp },
};

/** Parses every session log, reusing cached results for unchanged files. */
export function loadSessions(cfg: Config, state: State): SessionData[] {
  const out: SessionData[] = [];
  const live = new Set<string>();
  for (const src of cfg.sessionSources) {
    const a = ADAPTERS[src.kind];
    if (!a) continue;
    const dirs = [src.dir];
    if (src.kind === 'codex' && basename(src.dir) === 'sessions') dirs.push(join(dirname(src.dir), 'archived_sessions'));
    for (const log of dirs.flatMap(dir => findJsonl(dir, a.depth, src.kind === 'codex'))) {
      let st;
      try {
        st = statSync(log);
      } catch {
        continue;
      }
      live.add(log);
      const c = state.sessions[log];
      const data = c && c.mtimeMs === st.mtimeMs && c.size === st.size && (src.kind !== 'codex' || c.data?.conversation) ? c.data : a.parse(log);
      state.sessions[log] = { mtimeMs: st.mtimeMs, size: st.size, data };
      // Skip brain-sync's own summarizer runs and throwaway temp-dir sessions with nothing written.
      if (data && !data.cwd.startsWith(cfg.home)) out.push(data);
    }
  }
  // Keep registered chats if their source was cleaned up. Compression or a move
  // can change the pathname without changing the session's identity.
  const activeIds = new Set(out.map(s => s.kind + ':' + s.id));
  for (const [path, cached] of Object.entries(state.sessions)) {
    if (live.has(path)) continue;
    const s = cached.data;
    if (s && !activeIds.has(s.kind + ':' + s.id) && cfg.sessionSources.some(src => src.kind === s.kind && path.startsWith(src.dir + '/')) && !s.cwd.startsWith(cfg.home)) {
      out.push(s);
    } else {
      delete state.sessions[path];
    }
  }
  // A resumed Desktop thread can span several rollout files with overlapping turns.
  const threads = new Map<string, SessionData>();
  for (const s of out.filter(s => s.kind === 'codex').sort((a, b) => a.started.localeCompare(b.started))) {
    const prev = threads.get(s.id);
    if (!prev) {
      threads.set(s.id, { ...s });
      continue;
    }
    const old = prev.conversation ?? [];
    const next = s.conversation ?? [];
    const seen = new Set(old.map(m => m.id || [m.at, m.role, m.text].join('|')));
    // Retried rollouts sometimes repeat their opening messages with freshly assigned IDs.
    let prefix = 0;
    while (prefix < old.length && prefix < next.length && old[prefix].role === next[prefix].role && old[prefix].text === next[prefix].text) prefix++;
    const messages = [...old, ...next.slice(prefix).filter(m => !seen.has(m.id || [m.at, m.role, m.text].join('|')))].sort((a,b) => a.at.localeCompare(b.at));
    prev.conversation = messages;
    prev.prompts = messages.filter(m => m.role === 'You').map(m => m.text);
    prev.models = [...new Set([...prev.models, ...s.models])];
    prev.touched = [...new Set([...prev.touched, ...s.touched])];
    if (s.ended >= prev.ended) {
      prev.ended = s.ended;
      prev.logPath = s.logPath;
      prev.lastReply = s.lastReply || prev.lastReply;
    }
  }
  return [...out.filter(s => s.kind !== 'codex'), ...threads.values()].sort((x, y) => (x.started < y.started ? -1 : 1));
}
