# Changelog

## 0.3.0 (build 4) · 2026-12-15

### Look and feel
- A new glass look: the desktop sits on native macOS vibrancy, so your wallpaper glows through it. The menu bar and dock are translucent glass, and the About panel and approval cards are frosted glass that blurs what is behind them. With Reduce Transparency on, everything turns solid.
- Fluid motion: windows spring open, fade out on close and shrink toward the dock when minimized. The dock magnifies under the pointer and labels each app with its shortcut. Missions, timeline steps and approval cards ease in. Reduce Motion turns all of it off.
- Refined typography and spacing throughout, and a brand-new app icon.
- Agentic OS has its own ENTITY mark: the pixel E inside a pixel app window. It is the app icon and appears in the menu bar, About and Settings.

### Ease of use
- A real macOS menu bar: About, Settings (⌘,), New Mission (⌘N), Close Window (⌘W), Edit (cut, copy, paste, undo), View (zoom, full screen), an Apps menu with ⌘1 to ⌘6, Window, and Help links to the project, release notes and issue tracker.
- An About panel, opened from the menu or by clicking "Agentic OS" in the menu bar.
- The menu bar shows when you are offline.
- Complete empty and loading states: the mission list, Timeline, Files and Settings each say what is happening and what to do next, and never sit blank while loading.
- Settings, workspaces and the Terminal history recover gracefully if the first load fails.
- The Agents message box shows one clean focus ring.

### Performance
- The DMG is 14% smaller (137.5 MB to 118.7 MB) and the installed app is 22% smaller (326 MB to 255 MB): only the English Chromium resources ship, and package sources, docs and maps are left out.
- Faster start: the AI SDK and its six providers load the first time an API-key agent starts, not at launch, and every app except Mission Control loads the first time you open it (the startup bundle is 9% smaller).
- Measured on the installed app (three warm launches each): the window appears in 0.5 to 1.0 s (0.2.1: 1.2 to 2.5 s). At idle it uses 0.2% CPU and 158 MB of memory across all its processes, the same as 0.2.1, glass included: the large surfaces use native vibrancy instead of CSS blur, which would have cost 70 to 90 MB of GPU memory each.

### brain-sync
- Codex session notes carry the whole conversation, including shell commands and attached images. Archived and compressed (`.jsonl.zst`) rollouts are read, a resumed thread split over several rollout files becomes one note, and each conversation is also kept as its own Markdown copy that survives cleanup of the local rollouts.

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
