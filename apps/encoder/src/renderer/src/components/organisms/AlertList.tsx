import { useMemo, useState } from 'react';
import { MAX_ALERTS } from '@fala/protocol';
import { useConsole } from '../../state/ConsoleState';
import { alertText } from '../../domain/alerts';
import { DEFAULT_REPEATS, estimate } from '../../domain/airtime';
import { ExerciseToggle } from '../molecules/ExerciseToggle';
import { SizeEstimate } from '../molecules/SizeEstimate';
import { ALERT_RADII } from '../../domain/region';
import { Button, IconButton } from '../atoms/Button';
import { Segmented } from '../atoms/Field';
import { AlertPicker } from './AlertPicker';
import { SigningPanel } from './SigningPanel';

export function AlertList() {
  const { draft, setAlerts, setDrill, setAlertRadius } = useConsole();
  const [picking, setPicking] = useState(false);
  const size = useMemo(() => estimate(draft), [draft]);
  const full = draft.alerts.length >= MAX_ALERTS;

  const move = (index: number, by: -1 | 1) => {
    const next = [...draft.alerts];
    [next[index], next[index + by]] = [next[index + by]!, next[index]!];
    setAlerts(next);
  };

  return (
    <section className="messages-panel" aria-label="Komunikaty w rejonie">
      <div className="panel-body">
        <h2 className="section-title">Komunikaty w rejonie</h2>
        <p className="section-sub">Obowiązują w całym rejonie. Telefony pokazują je w tej kolejności, najważniejszy na górze.</p>
        {draft.alerts.length > 0 && (
          <ol className="stack plain" style={{ gap: 6 }}>
            {draft.alerts.map((code, i) => (
              <li key={code} className="alert-row">
                <span className="alert-row-text">{alertText(code)}</span>
                <IconButton icon="chevronUp" label="Wyżej" disabled={i === 0} onClick={() => move(i, -1)} />
                <IconButton icon="chevronDown" label="Niżej" disabled={i === draft.alerts.length - 1} onClick={() => move(i, 1)} />
                <IconButton icon="trash" label="Usuń" onClick={() => setAlerts(draft.alerts.filter((c) => c !== code))} />
              </li>
            ))}
          </ol>
        )}
        <Button variant="secondary" icon="plus" disabled={full} onClick={() => setPicking(true)}>
          Dodaj komunikat
        </Button>
        {full && <p className="field-hint">Najwyżej {MAX_ALERTS} komunikatów naraz. Usuń któryś, żeby dodać nowy.</p>}
        <div className="field">
          <span className="field-label">Zasięg komunikatów</span>
          <Segmented
            label="Zasięg komunikatów"
            options={ALERT_RADII.map(({ r, label }) => ({ value: String(r), label }))}
            value={String(draft.alertRadius)}
            onChange={(v) => setAlertRadius(Number(v))}
          />
          <span className="field-hint">Koło wokół środka rejonu. Telefon poza nim pokaże komunikaty jako dotyczące innego obszaru.</span>
        </div>
        <ExerciseToggle checked={draft.drill} onChange={setDrill} />
        <SizeEstimate estimate={size} repeats={DEFAULT_REPEATS} />
        <SigningPanel />
      </div>
      {picking && (
        <AlertPicker
          exclude={draft.alerts}
          onClose={() => setPicking(false)}
          onPick={(code) => {
            setAlerts([...draft.alerts, code]);
            setPicking(false);
          }}
        />
      )}
    </section>
  );
}
