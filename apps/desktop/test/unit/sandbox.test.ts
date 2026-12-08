import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

// A throwaway HOME, so the credential rules are exercised on fake files only.
const home = mkdtempSync(join(tmpdir(), 'aos-home-'));
let sb: typeof import('../../src/main/tools/sandbox');

beforeAll(async () => {
  process.env.HOME = home;
  mkdirSync(join(home, '.claude'), { recursive: true });
  writeFileSync(join(home, '.claude/.credentials.json'), 'FAKE-TOKEN');
  writeFileSync(join(home, '.netrc'), 'FAKE-NETRC');
  sb = await import('../../src/main/tools/sandbox');
});

const alive = (pattern: string) => {
  try {
    return execFileSync('pgrep', ['-f', pattern], { encoding: 'utf8' }).trim().length > 0;
  } catch {
    return false;
  }
};

describe.runIf(process.platform === 'darwin')('runSandboxed', () => {
  it('writes inside the root, but cannot read agent sign-in tokens', async () => {
    const root = mkdtempSync(join(tmpdir(), 'aos-sb-'));
    const r = await sb.runSandboxed(`echo hi > a.txt && cat a.txt; cat "$HOME/.claude/.credentials.json"; cat "$HOME/.netrc"; echo "key:$OPENAI_API_KEY"; echo end`, root, { ...process.env, HOME: home, OPENAI_API_KEY: 'FAKE-KEY' });
    expect(r.exitCode).toBe(0);
    expect(r.output).toContain('hi');
    expect(r.output).toContain('end');
    expect(r.output).not.toContain('FAKE-TOKEN');
    expect(r.output).not.toContain('FAKE-NETRC');
    expect(r.output).not.toContain('FAKE-KEY');
  });

  it('a timeout ends the whole process tree, not just the shell', async () => {
    const root = mkdtempSync(join(tmpdir(), 'aos-sb-'));
    // A unique fractional duration marks our sleeps for pgrep.
    const tag = `sleep 30.${Date.now() % 1_000_000}`;
    const t0 = Date.now();
    const r = await sb.runSandboxed(`${tag} & ${tag}; echo never`, root, process.env, { timeoutMs: 400 });
    expect(r.timedOut).toBe(true);
    expect(Date.now() - t0).toBeLessThan(8_000);
    await new Promise((res) => setTimeout(res, 300));
    expect(alive(tag)).toBe(false);
  }, 15_000);

  it('abort stops a background child too', async () => {
    const root = mkdtempSync(join(tmpdir(), 'aos-sb-'));
    const tag = `sleep 31.${Date.now() % 1_000_000}`;
    const ac = new AbortController();
    setTimeout(() => ac.abort(), 300);
    await sb.runSandboxed(`${tag} & wait`, root, process.env, { signal: ac.signal });
    await new Promise((res) => setTimeout(res, 300));
    expect(alive(tag)).toBe(false);
  }, 15_000);
});
