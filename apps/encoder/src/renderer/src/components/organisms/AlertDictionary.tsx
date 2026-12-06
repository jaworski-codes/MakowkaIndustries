import { useMemo, useState } from 'react';
import { ALERTS, groupByTopic } from '../../domain/alerts';
import { Icon } from '../atoms/Icon';

type Props = { chosen: number[]; full: boolean; onPick: (code: number) => void };

export function AlertDictionary({ chosen, full, onPick }: Props) {
  const [query, setQuery] = useState('');
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return groupByTopic(ALERTS.filter((a) => a.text.toLowerCase().includes(q)));
  }, [query]);

  return (
    <aside className="side left dictionary" aria-label="Słownik komunikatów">
      <div className="side-head">
        <h2 className="section-title">Słownik</h2>
        <p className="section-sub">Telefony mają te same teksty u siebie, więc w eterze leci tylko krótki kod.</p>
      </div>
      <label className="picker-search">
        <Icon name="search" size={18} />
        <input type="search" placeholder="Szukaj, np. woda, schron" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      {groups.length === 0 && <p className="section-sub">Nic nie pasuje do „{query.trim()}”.</p>}
      {groups.map((g) => (
        <section key={g.name} className="dict-group" aria-label={g.name}>
          <h3 className={`dict-topic tone-${g.tone}`}>{g.name}</h3>
          {g.alerts.map((a) => {
            const on = chosen.includes(a.code);
            return (
              <button
                key={a.code}
                type="button"
                className="dict-option"
                aria-pressed={on}
                disabled={on || full}
                title={full && !on ? 'Najwyżej tyle komunikatów naraz. Usuń któryś ze stanu rejonu.' : undefined}
                onClick={() => onPick(a.code)}
              >
                <span>{a.text}</span>
                <Icon name={on ? 'check' : 'plus'} size={16} />
              </button>
            );
          })}
        </section>
      ))}
    </aside>
  );
}
