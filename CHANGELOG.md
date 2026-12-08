# Changelog

## 0.2.1 (build 3) · 2026-12-08

### Power
- Running missions and tasks show a static progress icon. The spinners ran for the whole mission and kept the GPU drawing.
- brain-sync's watcher no longer runs a full pass every 5 minutes. It batches changes (15 s after the last one, at most every 2 minutes) and sets one timer for sessions that will be due a summary.
- brain-sync's Claude Code hooks no longer start a full sync after every file edit. While the watcher runs, only the end of a session triggers one, so it gets summarized right away.
- The Terminal feed sends only new output while a command runs. It used to resend up to 60 KB per command every 150 ms, and only the command that changed redraws.

### Fixes
- Two missions or change requests started at once on the same workspace start only one run. The second is refused, as it already was when the first was running.
- brain-sync: Codex sessions started within the same minute (their UUIDv7 ids share the first 8 characters) each get their own note. Before, up to three overwrote one file on every sync.

### Security
- Build, test and launch commands of agent-built code no longer inherit provider API keys from the environment Agentic OS was started from.
- Claude Code agents never see `ANTHROPIC_API_KEY`, so they always run on your Claude subscription, never billed to an API key by accident.

### Build
- The DMG is named `Agentic-OS-<version>-arm64.dmg`, the same as the release asset.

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
