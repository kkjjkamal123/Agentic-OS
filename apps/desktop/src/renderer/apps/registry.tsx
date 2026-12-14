import { Bot, FolderTree, History, Settings as SettingsIcon, SquareTerminal, Target, type LucideIcon } from 'lucide-react';
import { lazy, type ComponentType } from 'react';
import type { AppId } from '../shell/windows';
import { MissionApp } from './mission/MissionApp';

// Mission Control opens at launch; the other apps load the first time they're opened.
const AgentsApp = lazy(() => import('./agents/AgentsApp').then((m) => ({ default: m.AgentsApp })));
const FilesApp = lazy(() => import('./files/FilesApp').then((m) => ({ default: m.FilesApp })));
const TerminalApp = lazy(() => import('./terminal/TerminalApp').then((m) => ({ default: m.TerminalApp })));
const TimelineApp = lazy(() => import('./timeline/TimelineApp').then((m) => ({ default: m.TimelineApp })));
const SettingsApp = lazy(() => import('./settings/SettingsApp').then((m) => ({ default: m.SettingsApp })));

export interface AppDef {
  id: AppId;
  title: string;
  icon: LucideIcon;
  size: { w: number; h: number };
  component: ComponentType;
}

export const APPS: AppDef[] = [
  { id: 'mission', title: 'Mission Control', icon: Target, size: { w: 1040, h: 680 }, component: MissionApp },
  { id: 'agents', title: 'Agents', icon: Bot, size: { w: 980, h: 660 }, component: AgentsApp },
  { id: 'files', title: 'Files', icon: FolderTree, size: { w: 940, h: 620 }, component: FilesApp },
  { id: 'terminal', title: 'Terminal', icon: SquareTerminal, size: { w: 820, h: 480 }, component: TerminalApp },
  { id: 'timeline', title: 'Timeline', icon: History, size: { w: 720, h: 520 }, component: TimelineApp },
  { id: 'settings', title: 'Settings', icon: SettingsIcon, size: { w: 880, h: 620 }, component: SettingsApp },
];

export const appById = (id: AppId) => APPS.find((a) => a.id === id)!;
