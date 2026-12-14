import { APPS } from '../apps/registry';
import { cx } from '../components/ui';
import { useWindows, type AppId } from './windows';

export function Dock({ onLaunch }: { onLaunch: (id: AppId) => void }) {
  const windows = useWindows((s) => s.windows);
  return (
    <nav aria-label="Dock" className="pointer-events-none absolute inset-x-0 bottom-3 z-[100000] flex justify-center">
      <ul className="glass pointer-events-auto flex items-end gap-1.5 rounded-[18px] border border-line p-1.5" style={{ boxShadow: 'var(--shadow-dock), inset 0 1px 0 0 var(--glass-edge)' }}>
        {APPS.map((a, i) => {
          const running = windows.some((w) => w.id === a.id);
          const Icon = a.icon;
          return (
            <li key={a.id} className={cx(a.id === 'settings' && 'ml-1 border-l border-line pl-2.5')}>
              <button
                aria-label={a.title}
                onClick={() => onLaunch(a.id)}
                className="group relative flex h-11 w-11 items-center justify-center rounded-xl text-muted transition-[transform,background-color,color] duration-300 ease-[var(--spring)] hover:-translate-y-1 hover:scale-110 hover:bg-accent-soft hover:text-accent active:scale-95"
              >
                <Icon size={21} strokeWidth={1.75} />
                <span className={cx('absolute -bottom-1 h-1 w-1 rounded-full bg-accent transition-[opacity,transform] duration-300', running ? 'scale-100 opacity-100' : 'scale-0 opacity-0')} />
                <span
                  role="tooltip"
                  className="glass pointer-events-none absolute -top-9 whitespace-nowrap rounded-lg border border-line px-2 py-1 text-[11px] font-medium text-fg opacity-0 transition-[opacity,transform] duration-200 group-hover:-translate-y-0.5 group-hover:opacity-100 group-focus-visible:opacity-100"
                >
                  {a.title} <span className="text-faint">⌘{i + 1}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
