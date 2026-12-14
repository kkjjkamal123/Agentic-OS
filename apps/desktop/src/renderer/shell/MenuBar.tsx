import { WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { appById } from '../apps/registry';
import { Mark } from '../components/Mark';
import { ACTIVE, useMissions } from '../lib/missions';
import { focusedWindow, useWindows } from './windows';

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setTimeout(() => setNow(new Date()), 60_000 - (now.getTime() % 60_000) + 50);
    return () => clearTimeout(t);
  }, [now]);
  return (
    <time dateTime={now.toISOString()} className="tabular-nums">
      {now.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}{' '}
      {now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
    </time>
  );
}

/** OS network events only: no polling. */
function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

export function MenuBar({ onAbout }: { onAbout: () => void }) {
  const top = useWindows((s) => focusedWindow(s.windows));
  const running = useMissions((s) => s.missions?.filter((m) => ACTIVE.has(m.status)).length ?? 0);
  const online = useOnline();
  return (
    <header className="glass drag relative z-[100001] flex h-9 shrink-0 items-center gap-3 border-b border-line pl-[84px] pr-4 text-[13px]">
      <button onClick={onAbout} aria-label="About Agentic OS" className="no-drag flex items-center gap-2 rounded-md px-1.5 py-0.5 font-semibold tracking-tight transition-colors hover:bg-surface-3">
        <Mark size={14} />
        Agentic OS
      </button>
      {top && <span key={top.id} className="fade-in text-muted">{appById(top.id).title}</span>}
      <div className="ml-auto flex items-center gap-4 text-muted">
        {!online && (
          <span role="status" className="fade-in flex items-center gap-1.5 text-warning">
            <WifiOff size={13} /> Offline
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <span className={running ? 'h-1.5 w-1.5 rounded-full bg-accent' : 'h-1.5 w-1.5 rounded-full bg-success'} />
          {running ? `${running} mission${running > 1 ? 's' : ''} running` : 'Ready'}
        </span>
        <Clock />
      </div>
    </header>
  );
}
