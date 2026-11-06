# Changelog

## 0.2.0 (build 2) · 2026-11-06

### Security
- The built UI now carries its Content-Security-Policy as a `<meta>` tag. The response-header CSP never applied to `file://` pages.
- IPC handlers only answer the main window's top frame, and events go only to the main window, never to preview windows running agent-built code.
- Permission requests (camera, mic, location, notifications, USB and so on) are denied. Products under test may still go fullscreen, lock the pointer and copy to the clipboard. Webviews are blocked.
- A packaged app ignores `ELECTRON_RENDERER_URL`, so its UI can't be loaded from a URL set in the environment.
- Preview windows check the exact origin (`localhost:3000` no longer matches `localhost:30001`), and static pages stay inside their own folder.
- Revealing a folder that is an `.app` or another bundle shows it in Finder instead of launching it.
- Sandboxed commands can no longer read the agent CLIs' sign-in tokens (`~/.claude/.credentials.json`, `~/.codex/auth.json`), `~/.netrc` or `~/.git-credentials`.
- "Allow for session" no longer covers chained commands that share an allowed prefix, or anything that touches credentials.
- Test only opens real `.app` bundles, and launch paths can't escape the project (`/a/proj` vs `/a/proj2`).
- Command-line products run in Terminal inside the same sandbox as the checks.
- The Files app no longer follows symlinks out of the workspace.

### Fixes
- Timeouts, Stop and Cancel end a command's whole process tree. Dev servers and background jobs used to survive. Stuck agents get SIGKILL after a grace period.
- Cancel stops a running check command right away instead of after up to 15 minutes.
- Two quick Resume clicks no longer start two runs of the same mission.
- A Pause pressed while offline still holds after the connection returns.
- A mission whose product was built no longer fails just because no model could write the ship report. It gets a plain report.
- Undo now requires a recorded end state, and an undone mission can't be resumed into a half-reverted repo.
- On quit, missions stop without writing to the closed database. Next launch offers Resume as before.
- Missions interrupted by a quit are recovered even if they're older than the 50 the UI lists.
- Spawn or stdin errors from agent CLIs or brain-sync can't crash the main process. A failed spawn ends the turn instead of hanging.
- When a model switch can't start the next agent, the current session stays usable.
- Coder sessions are stopped when review or takeover fails, instead of idling until the mission ends.
- Notifications, the Dock icon and a second launch focus Agentic OS itself, not a preview window. The Dock icon also reopens the window while a preview is open.
- Workspace and vault folders must be full paths.
- brain-sync's installed wrapper uses Homebrew's stable `node` link, so `brew upgrade node` no longer breaks the hooks and the watcher.

### UX
- A failed launch or change request keeps the text you typed.
- Errors no longer carry over to the next mission you open. Pause, Cancel and Stop failures are shown.
- Live log lines aren't lost while a mission's log is loading.
- The Files app shows read and diff errors, and has a Refresh button.

### Build
- `npm run dist` / `dist:dir` pass `--publish never`, and `electron-builder.yml` sets `publish: null`.

## 0.1.0
- First release: Mission Control, multi-vendor agents, workspaces with an approval gate and sandbox, Brain Sync.
