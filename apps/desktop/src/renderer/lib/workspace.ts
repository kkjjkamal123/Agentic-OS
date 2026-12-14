import { create } from 'zustand';
import type { ApprovalRequest, CommandRun, RunUpdate, Workspace } from '@shared/workspace';

interface OsState {
  workspaces: Workspace[] | null;
  approvals: ApprovalRequest[];
  runs: CommandRun[];
  loadWorkspaces(): Promise<void>;
  loadRuns(): Promise<void>;
}

export const useOs = create<OsState>((set) => ({
  workspaces: null,
  approvals: [],
  runs: [],
  async loadWorkspaces() {
    // An empty list beats a window stuck on "loading"; the next change event fills it in.
    set({ workspaces: await window.aos.workspaces.list().catch(() => []) });
  },
  async loadRuns() {
    set({ runs: await window.aos.terminal.history().catch(() => []) });
  },
}));

/** Applies live updates; runs that didn't change keep their identity, so their rows don't re-render. */
export function mergeRuns(runs: CommandRun[], updates: RunUpdate[]): CommandRun[] {
  const byId = new Map(runs.map((r) => [r.id, r]));
  for (const { from, ...u } of updates) {
    const prev = byId.get(u.id);
    byId.set(u.id, { ...u, output: (prev?.output.slice(0, from) ?? '') + u.output });
  }
  return [...byId.values()].sort((a, b) => a.startedAt - b.startedAt).slice(-200);
}

if (typeof window !== 'undefined' && window.aos) {
  window.aos.on('workspaces:changed', (workspaces) => useOs.setState({ workspaces }));
  window.aos.on('approvals:changed', (approvals) => useOs.setState({ approvals }));
  window.aos.on('terminal:runs', (changed) => useOs.setState((s) => ({ runs: mergeRuns(s.runs, changed) })));
  void window.aos.approvals.list().then((approvals) => useOs.setState({ approvals }));
}
