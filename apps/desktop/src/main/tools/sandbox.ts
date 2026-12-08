import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { realpathSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { SECRETS } from '@shared/secrets';

const HOME = homedir();

// Package managers need their caches; everything else outside the workspace stays read-only.
const WRITABLE_CACHES = ['.npm', '.cache', 'Library/Caches', '.pnpm-store', '.yarn', '.bun', '.cargo', '.rustup', '.gradle', 'go/pkg', '.local/share/pnpm', '.deno', '.m2', 'Library/Developer/Xcode/DerivedData'];
const SECRET_DIRS = ['.ssh', '.aws', '.gnupg', 'Library/Keychains', '.config/gh', '.kube', '.docker'];
// Sign-in tokens of the agent CLIs themselves: sandboxed commands (builds, tests, the product) never need them.
const SECRET_FILES = ['.netrc', '.codex/auth.json', '.claude/.credentials.json', '.git-credentials'];

const real = (p: string) => {
  try {
    return realpathSync(p);
  } catch {
    return p;
  }
};
const q = (p: string) => JSON.stringify(real(p));

export function profile(root: string, extraWritable: string[] = [], opts: { keychain?: boolean } = {}): string {
  const secrets = SECRET_DIRS.filter((d) => !(opts.keychain && d === 'Library/Keychains'));
  const writable = [root, ...extraWritable, tmpdir(), '/private/tmp', '/private/var/folders', ...WRITABLE_CACHES.map((c) => join(HOME, c))];
  return [
    '(version 1)',
    '(allow default)',
    `(deny file-write* (require-not (require-any ${writable.map((p) => `(subpath ${q(p)})`).join(' ')} (literal "/dev/null") (literal "/dev/tty") (regex #"^/dev/ttys[0-9]+$") (literal "/dev/dtracehelper") (subpath "/dev/fd"))))`,
    `(deny file-read* ${secrets.map((d) => `(subpath ${q(join(HOME, d))})`).join(' ')} ${SECRET_FILES.map((f) => `(literal ${q(join(HOME, f))})`).join(' ')})`,
  ].join('\n');
}

/** The same confinement for commands that must run in a real Terminal (interactive CLI products). */
export function profileFile(root: string): string {
  const text = profile(root);
  const path = join(tmpdir(), `aos-sandbox-${createHash('sha256').update(text).digest('hex').slice(0, 16)}.sb`);
  writeFileSync(path, text, { mode: 0o600 });
  return path;
}

export interface RunResult {
  exitCode: number | null;
  output: string;
  timedOut: boolean;
}

const MAX_OUTPUT = 200_000;

/** Agent-written code runs here: API keys the app was launched with stay out of its reach. */
export function withoutSecrets(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const out = { ...env };
  for (const s of SECRETS) delete out[s.env];
  return out;
}
const KILL_GRACE_MS = 3_000;

/** Runs a shell command confined by macOS Seatbelt: writes only inside `root` (plus caches/tmp), no secret reads. */
export function runSandboxed(
  command: string,
  root: string,
  env: NodeJS.ProcessEnv,
  opts: { timeoutMs?: number; signal?: AbortSignal; onData?: (chunk: string) => void } = {},
): Promise<RunResult> {
  return new Promise((resolve) => {
    // Own process group, so a timeout or Stop also ends what the command started (dev servers, watchers).
    const child = spawn('/usr/bin/sandbox-exec', ['-p', profile(root), '/bin/zsh', '-c', command], {
      cwd: root,
      env: { ...withoutSecrets(env), CI: '1', FORCE_COLOR: '0', NO_COLOR: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: true,
    });
    let exited = false;
    const killTree = (sig: NodeJS.Signals) => {
      if (exited || child.pid === undefined) return;
      try {
        process.kill(-child.pid, sig);
      } catch {
        child.kill(sig);
      }
    };
    const stop = () => {
      killTree('SIGTERM');
      setTimeout(() => killTree('SIGKILL'), KILL_GRACE_MS).unref();
    };
    let output = '';
    let timedOut = false;
    const take = (d: Buffer) => {
      const s = d.toString();
      if (output.length < MAX_OUTPUT) output += s.slice(0, MAX_OUTPUT - output.length);
      opts.onData?.(s);
    };
    child.stdout!.on('data', take);
    child.stderr!.on('data', take);
    const timer = setTimeout(() => {
      timedOut = true;
      stop();
    }, opts.timeoutMs ?? 10 * 60_000);
    opts.signal?.addEventListener('abort', stop, { once: true });
    if (opts.signal?.aborted) stop();
    child.on('exit', () => {
      // The shell is gone; take down anything it left running in its group too.
      killTree('SIGTERM');
      exited = true;
    });
    child.on('close', (code) => {
      exited = true;
      clearTimeout(timer);
      opts.signal?.removeEventListener('abort', stop);
      resolve({ exitCode: code, output, timedOut });
    });
    child.on('error', (e) => {
      exited = true;
      clearTimeout(timer);
      opts.signal?.removeEventListener('abort', stop);
      resolve({ exitCode: null, output: e.message, timedOut });
    });
  });
}
