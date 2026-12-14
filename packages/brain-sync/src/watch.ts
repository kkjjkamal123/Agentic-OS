import { existsSync, mkdirSync, readFileSync, statSync, unlinkSync, watch, writeFileSync, type FSWatcher } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import type { Config } from './config.ts';
import { alive } from './lock.ts';
import { findJsonl } from './sessions/common.ts';
import { sync } from './sync.ts';

/** Paths inside these never matter — builds churn them constantly. */
const NOISY = /(^|\/)(node_modules|\.git|\.worktrees|DerivedData|\.build|build|dist|out|target|__pycache__|\.venv|venv|\.next|\.cache|\.swiftpm|xcuserdata|Pods)(\/|$)|\.DS_Store$|\.brain-sync\.tmp$/;

// A full pass reads every project; on battery, a vault a minute or two behind is fine.
const DEBOUNCE_MS = 15_000;
const MAX_WAIT_MS = 120_000;

const pidFile = (cfg: Config) => join(cfg.home, 'watch.pid');

/** The hook skips its own sync while the watcher runs: the watcher already sees every change. */
export function watcherAlive(cfg: Config): boolean {
  try {
    return alive(Number(readFileSync(pidFile(cfg), 'utf8')));
  } catch {
    return false;
  }
}

export function startWatch(cfg: Config, log: (m: string) => void): () => void {
  const watchers: FSWatcher[] = [];
  let timer: NodeJS.Timeout | undefined;
  let firstEventAt = 0;
  let idle: NodeJS.Timeout | undefined;
  let running = false;
  let again = false;

  const run = async (why: string) => {
    if (running) {
      again = true;
      return;
    }
    running = true;
    attach(); // session folders created since startup (e.g. the first Codex run)
    try {
      const r = await sync({ config: cfg, log });
      if (r.ran && (r.written || r.summarized || r.deleted || r.archived)) {
        log(`sync (${why}): ${r.written} written, ${r.summarized} summarized, ${r.deleted + r.archived} removed — ${r.notes} notes in ${r.ms} ms`);
      }
      if (r.summarized >= cfg.summarize.maxPerRun) again = true;
    } catch (e) {
      log(`sync failed: ${(e as Error).stack ?? e}`);
    } finally {
      running = false;
      if (again) {
        again = false;
        schedule('queued');
      }
    }
  };

  const schedule = (why: string) => {
    const now = Date.now();
    if (!timer) firstEventAt = now;
    clearTimeout(timer);
    const wait = Math.max(0, Math.min(DEBOUNCE_MS, firstEventAt + MAX_WAIT_MS - now));
    timer = setTimeout(() => {
      timer = undefined;
      void run(why);
    }, wait);
  };

  // No periodic pass: a session is due a summary once it has been quiet for idleMs, so one
  // timer after its last write is enough.
  const sessionDirs = cfg.sessionSources.map((s) => s.dir);
  const armIdle = () => {
    if (!cfg.summarize.enabled) return;
    clearTimeout(idle);
    idle = setTimeout(() => void run('idle sessions'), cfg.summarize.idleMs + 5_000);
  };

  const dirs = [cfg.projectsRoot, ...cfg.extraRoots.map((r) => r.dir), cfg.missionsDir, ...cfg.sessionSources.map((s) => s.dir)];
  // Some macOS sessions deny recursive file events. A small metadata scan
  // also catches rollouts moved into archived_sessions between events.
  const codexDirs = cfg.sessionSources.filter(s => s.kind === 'codex').flatMap(s =>
    basename(s.dir) === 'sessions' ? [s.dir, join(dirname(s.dir), 'archived_sessions')] : [s.dir]
  );
  const signature = () => codexDirs.flatMap(d => findJsonl(d, 5, true)).map(p => {
    const st = statSync(p, { throwIfNoEntry: false });
    return p + ':' + st?.size + ':' + st?.mtimeMs;
  }).join('\n');
  let lastSignature = signature();
  const retryAfter = new Map<string, number>();
  const poll = codexDirs.length ? setInterval(() => {
    const current = signature();
    if (current !== lastSignature) {
      lastSignature = current;
      schedule('Codex history changed');
      armIdle();
    }
  }, 30_000) : undefined;
  const attach = () => {
    for (const d of dirs) {
      if ((retryAfter.get(d) ?? 0) > Date.now()) continue;
      if (watchers.some((w) => (w as any).__dir === d) || !existsSync(d)) continue;
      try {
        const w = watch(d, { recursive: true }, (_ev, name) => {
          const n = name?.toString() ?? '';
          if (n && NOISY.test(n)) return;
          schedule(`change in ${d}`);
          if (sessionDirs.includes(d)) armIdle();
        });
        (w as any).__dir = d;
        w.on('error', (e) => {
          log(`watcher error on ${d}: ${e.message}`);
          retryAfter.set(d, Date.now() + 5 * 60_000);
          w.close();
          watchers.splice(watchers.indexOf(w), 1);
        });
        watchers.push(w);
        log(`watching ${d}`);
      } catch (e) {
        log(`cannot watch ${d}: ${(e as Error).message}`);
      }
    }
  };

  mkdirSync(cfg.home, { recursive: true });
  writeFileSync(pidFile(cfg), String(process.pid));
  void run('startup');

  return () => {
    clearTimeout(timer);
    clearTimeout(idle);
    clearInterval(poll);
    for (const w of watchers) w.close();
    try {
      if (readFileSync(pidFile(cfg), 'utf8') === String(process.pid)) unlinkSync(pidFile(cfg));
    } catch {
      // already gone
    }
  };
}
