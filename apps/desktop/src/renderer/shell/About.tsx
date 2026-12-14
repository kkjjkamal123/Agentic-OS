import { ExternalLink } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AppInfo } from '@shared/ipc';
import { APP_VERSION } from '@shared/version';
import { Mark } from '../components/Mark';
import { Button } from '../components/ui';

const REPO = 'https://github.com/kkjjkamal123/Agentic-OS';

export function About({ onClose }: { onClose: () => void }) {
  const [info, setInfo] = useState<AppInfo | null>(null);
  useEffect(() => {
    void window.aos.app.info().then(setInfo, () => {});
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const open = (url: string) => void window.aos.system.openExternal(url).catch(() => {});
  return (
    <div className="fade-in absolute inset-0 z-[100003] flex items-center justify-center bg-black/25" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="about-title" className="frost pop-in w-[340px] rounded-2xl border border-line p-7 text-center" style={{ boxShadow: 'var(--shadow-window)' }}>
        <div className="mx-auto mb-4 flex h-[88px] w-[88px] items-center justify-center rounded-[22px] bg-gradient-to-b from-[#26262b] to-[#050506] text-white shadow-lg ring-1 ring-white/10">
          <Mark size={46} />
        </div>
        <h2 id="about-title" className="text-lg font-semibold tracking-tight">Agentic OS</h2>
        <p className="mt-0.5 text-xs text-muted">Version {APP_VERSION}</p>
        <p className="mt-3 text-[13px] leading-relaxed text-muted">
          One goal in, a finished product out. Your agents plan, build in parallel, review each other and ship.
        </p>
        {info && (
          <p className="mt-3 text-[11px] text-faint">
            Electron {info.versions.electron} · Chromium {info.versions.chrome.split('.')[0]} · Node {info.versions.node}
          </p>
        )}
        <div className="mt-5 flex justify-center gap-2">
          <Button onClick={() => open(`${REPO}/releases`)}>Release notes <ExternalLink size={12} /></Button>
          <Button variant="primary" autoFocus onClick={onClose}>Done</Button>
        </div>
        <p className="mt-5 text-[11px] text-faint">An ENTITY product · Made by Kamalesh VS</p>
      </div>
    </div>
  );
}
