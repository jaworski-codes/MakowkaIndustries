import { useMemo } from 'react';
import { MAX_ALERTS } from '@fala/protocol';
import { useConsole } from '../../state/ConsoleState';
import { alertText, toneOf, topicOf } from '../../domain/alerts';
import { DEFAULT_REPEATS, estimate } from '../../domain/airtime';
import { ALERT_RADII } from '../../domain/region';
import { VALIDITY_OPTIONS, type ValidMinutes } from '../../domain/validity';
import { useBroadcastState } from '../../state/BroadcastState';
import { ExerciseToggle } from '../molecules/ExerciseToggle';
import { SizeEstimate } from '../molecules/SizeEstimate';
import { IconButton } from '../atoms/Button';
import { Segmented } from '../atoms/Field';

export function AlertList() {
  const { draft, setAlerts, setDrill, setAlertRadius } = useConsole();
  const { validMinutes, setValidMinutes } = useBroadcastState();
  const size = useMemo(() => estimate(draft), [draft]);

  const move = (index: number, by: -1 | 1) => {
    const next = [...draft.alerts];
    [next[index], next[index + by]] = [next[index + by]!, next[index]!];
    setAlerts(next);
  };

  return (
    <section className="region-state" aria-label="Komunikaty w rejonie">
      <div className="region-state-body">
        <div className="side-head">
          <h2 className="section-title">Komunikaty w rejonie</h2>
          <p className="section-sub">
            Telefony pokazują je w tej kolejności, najważniejszy na górze. Najwyżej {MAX_ALERTS} naraz ({draft.alerts.length} wybrane).
          </p>
        </div>
        {draft.alerts.length === 0 ? (
          <p className="region-empty">Brak komunikatów. Wybierz pierwszy ze słownika po lewej, a pojawi się tutaj i na podglądzie telefonu.</p>
        ) : (
          <ol className="plain region-alerts">
            {draft.alerts.map((code, i) => (
              <li key={code} className={`region-alert tone-${toneOf(code)}`}>
                <span className="region-alert-text">
                  {alertText(code)}
                  <span className="region-alert-topic">{topicOf(code).name}</span>
                </span>
                <IconButton icon="chevronUp" label="Wyżej" disabled={i === 0} onClick={() => move(i, -1)} />
                <IconButton icon="chevronDown" label="Niżej" disabled={i === draft.alerts.length - 1} onClick={() => move(i, 1)} />
                <IconButton icon="trash" label="Usuń" onClick={() => setAlerts(draft.alerts.filter((c) => c !== code))} />
              </li>
            ))}
          </ol>
        )}
        <div className="region-settings">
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
          <div className="field">
            <span className="field-label">Ważność komunikatów</span>
            <Segmented
              label="Ważność komunikatów"
              options={VALIDITY_OPTIONS.map((o) => ({ value: String(o.minutes), label: o.label }))}
              value={String(validMinutes)}
              onChange={(v) => setValidMinutes(Number(v) as ValidMinutes)}
            />
            <span className="field-hint">
              Liczona od podpisu wiadomości. Po tym czasie telefon przenosi komunikaty do historii, chyba że konsola nada je ponownie. Zmiana działa
              od następnej podpisanej wiadomości: po zmianie komunikatów albo 15 min przed końcem ważności.
            </span>
          </div>
          <ExerciseToggle checked={draft.drill} onChange={setDrill} />
          <SizeEstimate estimate={size} repeats={DEFAULT_REPEATS} />
        </div>
      </div>
    </section>
  );
}
