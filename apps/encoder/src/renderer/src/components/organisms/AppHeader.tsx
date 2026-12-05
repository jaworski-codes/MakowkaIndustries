import { colors } from '@fala/tokens';
import { Icon } from '../atoms/Icon';
import { useConsole } from '../../state/ConsoleState';
import { SENDER } from '../../domain/region';

export type Section = 'points' | 'messages' | 'history';

const SECTIONS: { id: Section; label: string }[] = [
  { id: 'points', label: 'Punkty' },
  { id: 'messages', label: 'Komunikaty' },
  { id: 'history', label: 'Historia' },
];

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

export function AppHeader({ section, onSection }: { section: Section; onSection: (s: Section) => void }) {
  const { playback, onAir } = useConsole();
  return (
    <header className={`header ${window.fala?.platform === 'darwin' ? 'mac' : ''}`}>
      <div className="brand">
        <Icon name="wave" size={24} color={colors.text} />
        <span className="brand-name">Fala</span>
        <span className="brand-sub">Konsola nadawcy</span>
      </div>
      <nav className="nav" aria-label="Sekcje">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            className="nav-item"
            aria-current={s.id === section ? 'page' : undefined}
            onClick={() => onSection(s.id)}
          >
            {s.label}
          </button>
        ))}
      </nav>
      <div className="header-meta">
        <span className="header-status">
          <span className={`dot ${playback ? 'busy' : ''}`} />
          {playback ? `Nadaję ${playback.repeat} z ${playback.of}` : 'Nadajnik gotowy'}
          {onAir && <span className="dim">wiadomość #{onAir.messageId}</span>}
        </span>
        <span className="header-sender">
          <Icon name="building" size={18} />
          {SENDER.name}
        </span>
        <span className="avatar" role="img" aria-label={`Zalogowana: ${SENDER.operator}`}>
          {initials(SENDER.operator)}
        </span>
      </div>
    </header>
  );
}
