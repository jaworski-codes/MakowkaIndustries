import { useMemo, useState } from 'react';
import { ALERTS, type Alert } from '../../domain/spec';
import { Icon } from '../atoms/Icon';
import { IconButton } from '../atoms/Button';
import { useEscape } from '../screens/useEscape';

/** UI-only topic names for the high byte of an alert code; the protocol gives the grouping no meaning. */
const TOPICS: Record<number, string> = {
  0x01: 'Ogólne',
  0x02: 'Zostań w ukryciu',
  0x03: 'Ewakuacja',
  0x04: 'Powódź',
  0x05: 'Pożar',
  0x06: 'Skażenie',
  0x07: 'Pogoda',
  0x08: 'Prąd, woda, łączność',
  0x09: 'Szpitale',
  0x0a: 'Inne',
};

function groupByTopic(alerts: Alert[]): [string, Alert[]][] {
  const groups = new Map<string, Alert[]>();
  for (const a of alerts) {
    const topic = TOPICS[a.code >> 8] ?? 'Inne';
    groups.set(topic, [...(groups.get(topic) ?? []), a]);
  }
  return [...groups];
}

type Props = { exclude: number[]; onPick: (code: number) => void; onClose: () => void };

export function AlertPicker({ exclude, onPick, onClose }: Props) {
  const [query, setQuery] = useState('');
  useEscape(onClose, true);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return groupByTopic(ALERTS.filter((a) => !exclude.includes(a.code) && a.text.toLowerCase().includes(q)));
  }, [query, exclude]);

  return (
    <div className="alert-picker" role="dialog" aria-label="Dodaj komunikat">
      <div className="alert-picker-head">
        <h2 className="section-title">Dodaj komunikat</h2>
        <IconButton icon="close" label="Zamknij" onClick={onClose} />
      </div>
      <label className="picker-search">
        <Icon name="search" size={18} />
        <input autoFocus type="search" placeholder="Szukaj, np. woda, schron" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <div className="alert-picker-list">
        {groups.length === 0 && <p className="section-sub">Nic nie pasuje.</p>}
        {groups.map(([topic, alerts]) => (
          <section key={topic} className="stack" style={{ gap: 6 }}>
            <h3 className="picker-topic">{topic}</h3>
            {alerts.map((a) => (
              <button key={a.code} type="button" className="picker-option" onClick={() => onPick(a.code)}>
                <span>{a.text}</span>
                <Icon name="plus" size={18} />
              </button>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
