import { colors } from '@fala/tokens';
import { Icon } from '../atoms/Icon';

export type Section = 'points' | 'messages' | 'history';

const SECTIONS: { id: Section; label: string }[] = [
  { id: 'points', label: 'Punkty' },
  { id: 'messages', label: 'Komunikaty' },
  { id: 'history', label: 'Historia' },
];

export function AppHeader({ section, onSection }: { section: Section; onSection: (s: Section) => void }) {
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
    </header>
  );
}
