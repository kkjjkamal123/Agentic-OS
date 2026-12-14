import { app, Menu, shell, type MenuItemConstructorOptions } from 'electron';
import type { MenuCommand } from '@shared/ipc';

const REPO = 'https://github.com/kkjjkamal123/Agentic-OS';

const APPS: [MenuCommand, string][] = [
  ['mission', 'Mission Control'],
  ['agents', 'Agents'],
  ['files', 'Files'],
  ['terminal', 'Terminal'],
  ['timeline', 'Timeline'],
  ['settings', 'Settings'],
];

/** The native menu bar. Items that act inside the desktop are sent to the UI as commands. */
export function installMenu(send: (c: MenuCommand) => void, isDev: boolean) {
  const template: MenuItemConstructorOptions[] = [
    {
      label: app.name,
      submenu: [
        { label: `About ${app.name}`, click: () => send('about') },
        { type: 'separator' },
        { label: 'Settings…', accelerator: 'CmdOrCtrl+,', click: () => send('settings') },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'File',
      submenu: [
        { label: 'New Mission', accelerator: 'CmdOrCtrl+N', click: () => send('new-mission') },
        { type: 'separator' },
        { label: 'Close Window', accelerator: 'CmdOrCtrl+W', click: () => send('close') },
      ],
    },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        ...(isDev ? [{ role: 'reload' } as const, { role: 'toggleDevTools' } as const, { type: 'separator' } as const] : []),
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Apps',
      submenu: APPS.map(([id, label], i) => ({ label, accelerator: `CmdOrCtrl+${i + 1}`, click: () => send(id) })),
    },
    { role: 'windowMenu' },
    {
      role: 'help',
      submenu: [
        { label: `${app.name} on GitHub`, click: () => void shell.openExternal(REPO) },
        { label: 'Release Notes', click: () => void shell.openExternal(`${REPO}/releases`) },
        { label: 'Report an Issue', click: () => void shell.openExternal(`${REPO}/issues/new`) },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
