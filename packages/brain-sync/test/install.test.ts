import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { isOurs, stableNode } from '../src/install.ts';

test('hook detection matches the quoted launcher command and nothing else', () => {
  const entry = (command: string) => ({ hooks: [{ type: 'command', command }] });
  assert.ok(isOurs(entry('"/Users/me/.brain-sync/bin/brain-sync" hook')));
  assert.ok(isOurs(entry('/Users/me/.brain-sync/bin/brain-sync hook')));
  assert.ok(!isOurs(entry('echo hello')));
  assert.ok(!isOurs(entry('"/Users/me/.brain-sync/bin/brain-sync" sync')));
});

test('the wrapper uses a stable node path that survives a Homebrew upgrade', () => {
  const root = mkdtempSync(join(tmpdir(), 'bs-node-'));
  const cellar = join(root, 'Cellar/node/26.0.0/bin/node');
  mkdirSync(join(root, 'Cellar/node/26.0.0/bin'), { recursive: true });
  mkdirSync(join(root, 'bin'));
  writeFileSync(cellar, '');
  symlinkSync(cellar, join(root, 'bin/node'));
  assert.equal(stableNode(cellar, [join(root, 'missing'), join(root, 'bin/node')]), join(root, 'bin/node'));
  // Some other node (nvm, a different install): keep the exact binary.
  assert.equal(stableNode('/elsewhere/node', [join(root, 'bin/node')]), '/elsewhere/node');
});
