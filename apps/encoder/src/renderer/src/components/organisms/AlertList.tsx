import { useState } from 'react';
import { useConsole } from '../../state/ConsoleState';
import { ALERTS, formatAlertCode } from '../../domain/spec';
import { ExerciseToggle } from '../molecules/ExerciseToggle';
import { Button, IconButton } from '../atoms/Button';
import { AlertPicker } from './AlertPicker';
import { BroadcastPanel } from './BroadcastPanel';

const textOf = (code: number) => ALERTS.find((a) => a.code === code)?.text ?? formatAlertCode(code);

export function AlertList() {
  const { draft, setAlerts, setExercise } = useConsole();
  const [picking, setPicking] = useState(false);

  const move = (index: number, by: -1 | 1) => {
    const next = [...draft.alerts];
    [next[index], next[index + by]] = [next[index + by]!, next[index]!];
    setAlerts(next);
  };

  return (
    <aside className="side right" aria-label="Komunikaty w rejonie">
      <div className="side-body">
        <h2 className="section-title">Komunikaty w rejonie</h2>
        <p className="section-sub">Obowiązują w całym rejonie. Telefony pokazują je w tej kolejności, najważniejszy na górze.</p>
        {draft.alerts.length > 0 && (
          <ol className="stack plain" style={{ gap: 6 }}>
            {draft.alerts.map((code, i) => (
              <li key={code} className="alert-row">
                <span className="alert-row-text">{textOf(code)}</span>
                <IconButton icon="chevronUp" label="Wyżej" disabled={i === 0} onClick={() => move(i, -1)} />
                <IconButton icon="chevronDown" label="Niżej" disabled={i === draft.alerts.length - 1} onClick={() => move(i, 1)} />
                <IconButton icon="trash" label="Usuń" onClick={() => setAlerts(draft.alerts.filter((c) => c !== code))} />
              </li>
            ))}
          </ol>
        )}
        <Button variant="secondary" icon="plus" onClick={() => setPicking(true)}>
          Dodaj komunikat
        </Button>
        <ExerciseToggle checked={draft.exercise} onChange={setExercise} />
        <BroadcastPanel />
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
    </aside>
  );
}
