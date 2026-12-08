import { describe, expect, it, vi } from 'vitest';
import type { CommandRun, RunUpdate } from '@shared/workspace';
import { TerminalFeed } from '../../src/main/tools/terminal';
import { mergeRuns } from '../../src/renderer/lib/workspace';

describe('terminal feed', () => {
  it('sends each byte of output once, and the UI rebuilds the full log', () => {
    vi.useFakeTimers();
    const batches: RunUpdate[][] = [];
    const feed = new TerminalFeed(({ runs }) => batches.push(runs));
    const id = feed.start('s', 'Test', '/w', 'npm run build');
    feed.append(id, 'compiling…\n');
    vi.advanceTimersByTime(200);
    feed.append(id, 'done\n');
    feed.append(id, '');
    feed.finish(id, 0);
    vi.advanceTimersByTime(200);
    vi.useRealTimers();

    expect(batches.map((b) => b.map((u) => [u.from, u.output]))).toEqual([[[0, 'compiling…\n']], [[11, 'done\n']]]);
    let runs: CommandRun[] = [];
    for (const b of batches) runs = mergeRuns(runs, b);
    expect(runs).toEqual(feed.history());
    expect(runs[0]).not.toHaveProperty('from');
  });

  it('runs without updates keep their identity', () => {
    const a: CommandRun = { id: 'a', sessionId: 's', agent: 'x', cwd: '/', command: 'ls', output: 'one', exitCode: 0, startedAt: 1 };
    const b: CommandRun = { ...a, id: 'b', exitCode: null, startedAt: 2 };
    const next = mergeRuns([a, b], [{ ...b, from: 3, output: ' two' }]);
    expect(next[0]).toBe(a);
    expect(next[1].output).toBe('one two');
  });
});
