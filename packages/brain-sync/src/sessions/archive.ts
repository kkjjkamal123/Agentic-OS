import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, relative, sep } from 'node:path';
import type { Config } from '../config.ts';
import { escapeMd, fmtDate, frontmatter, seg } from '../render/md.ts';
import type { SessionData } from '../types.ts';
import { compose } from '../vault/write.ts';

function archiveGroup(s: SessionData, cfg: Config): string {
  const rel = relative(cfg.projectsRoot, s.cwd).split(sep);
  if (rel[0] && rel[0] !== '..' && rel[1]) return seg(rel[1]);
  for (const root of cfg.extraRoots) {
    const name = relative(root.dir, s.cwd).split(sep)[0];
    if (name && name !== '..') return seg(name);
  }
  const docs = join(homedir(), 'Documents');
  if (!s.cwd || [homedir(), docs].includes(s.cwd) || s.cwd.startsWith(join(docs, 'Codex') + sep)) return 'General';
  if (s.cwd.startsWith('/private/var/folders/') || s.cwd.startsWith('/tmp/')) return 'Temporary workspaces';
  return seg(basename(s.cwd));
}

/** Independent Markdown copies survive cleanup of local rollouts. */
export function archiveCodex(sessions: SessionData[], cfg: Config): void {
  const root = join(cfg.projectsRoot, 'Codex');
  for (const s of sessions) {
    if (s.kind !== 'codex' || !s.conversation?.length) continue;
    const dir = join(root, archiveGroup(s, cfg), 'Sessions');
    const name = seg((s.prompts[0] || s.title).split('\n')[0], 45);
    const day = fmtDate(s.started).slice(0, 10);
    const dest = join(dir, day + ' ' + name + ' (' + seg(s.id, 48) + ').md');
    // Skip symlinks at every new level before creating or replacing anything.
    for (const path of [root, dirname(dir), dir]) {
      if (existsSync(path) && realpathSync(path) !== join(realpathSync(cfg.projectsRoot), relative(cfg.projectsRoot, path))) throw Error('Archive directory is a symlink: ' + path);
      mkdirSync(path, { recursive: true });
    }
    const existing = existsSync(dest) ? readFileSync(dest, 'utf8') : null;
    const header = frontmatter({ codex_session: s.id, tool: 'Codex', started: s.started, cwd: s.cwd });
    if (existing !== null && (lstatSync(dest).isSymbolicLink() || !existing.startsWith('---\ncodex_session: ' + JSON.stringify(s.id) + '\n'))) throw Error('Archive filename in use: ' + dest);
    const body = [header, '# ' + escapeMd(s.title), ...s.conversation.map(m =>
      '## ' + m.role + '\n\n' + m.text.replace(/^%% brain:user/gm, '\\%\\% brain:user')
    )].join('\n\n');
    const content = compose(body, existing);
    if (content !== existing) {
      const tmp = join(dir, '.' + process.pid + '.brain-sync.tmp');
      writeFileSync(tmp, content, { flag: 'wx', mode: 0o600 });
      renameSync(tmp, dest);
    }
    s.transcriptPath = dest;
  }
}
