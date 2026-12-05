import { useState } from 'react';
import { useConsole } from '../../state/ConsoleState';
import { diffState } from '../../domain/changes';
import { estimate } from '../../domain/encoder';
import { REPEAT_OPTIONS, VALIDITY_OPTIONS } from '../../domain/forms';
import { SizeEstimate } from '../molecules/SizeEstimate';
import { ErrorList, Select } from '../atoms/Field';
import { Button, IconButton } from '../atoms/Button';

const changesWord = (n: number) => (n === 1 ? 'zmiana' : n >= 2 && n <= 4 ? 'zmiany' : 'zmian');
const clock = (t: number) => new Date(t).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });

/** One STAN message carries the whole region, so every change goes out by broadcasting the full state again. */
export function BroadcastPanel() {
  const { draft, onAir, playback, validMinutes, setValidMinutes, repeats, setRepeats, broadcast, stopBroadcast, discardChanges } =
    useConsole();
  const [errors, setErrors] = useState<string[]>([]);
  const changes = diffState(onAir?.state, draft);
  const pending = changes.count > 0 || !onAir;
  const send = () => setErrors(broadcast());

  return (
    <section className="broadcast" aria-label="Nadawanie">
      <div className="broadcast-head">
        <h2 style={{ fontSize: 15 }}>Stan rejonu</h2>
        <span className="dim">{pending ? `${changes.count} ${changesWord(changes.count)} do nadania` : 'bez zmian'}</span>
      </div>
      <SizeEstimate estimate={estimate(draft)} repeats={repeats} />
      <div className="broadcast-row">
        <Select aria-label="Ważne" value={validMinutes} onChange={(e) => setValidMinutes(Number(e.target.value))}>
          {VALIDITY_OPTIONS.map((o) => (
            <option key={o.minutes} value={o.minutes}>
              Ważne {o.label}
            </option>
          ))}
        </Select>
        <Select aria-label="Powtórzenia" className="select narrow" value={repeats} onChange={(e) => setRepeats(Number(e.target.value))}>
          {REPEAT_OPTIONS.map((n) => (
            <option key={n} value={n}>
              {n}×
            </option>
          ))}
        </Select>
        {changes.count > 0 && onAir && <IconButton icon="undo" label="Cofnij zmiany do ostatnio nadanego stanu" onClick={discardChanges} />}
      </div>
      <ErrorList errors={errors} />
      <Button size="lg" icon="send" disabled={!!playback} onClick={send}>
        {pending ? `Nadaj stan rejonu (${repeats}×)` : `Nadaj jeszcze raz (${repeats}×)`}
      </Button>
      {onAir && (
        <div className="on-air" role="status" aria-live="polite">
          <div className="on-air-head">
            <span className={`dot ${playback ? 'busy' : ''}`} />
            <strong>
              {playback ? `Nadaję: ${playback.repeat} z ${playback.of}` : 'Nadane'} · wiadomość #{onAir.messageId}
            </strong>
            {playback && <IconButton icon="close" label="Przerwij nadawanie" onClick={stopBroadcast} />}
          </div>
          {playback && (
            <div className="progress">
              <div style={{ width: `${playback.fraction * 100}%` }} />
            </div>
          )}
          <div className="on-air-meta">
            <span className="dim">
              Telefony pokazują ten stan do {clock(onAir.validUntil)}
              {onAir.state.exercise && ' · ĆWICZENIA'}
            </span>
            <span className="chip mock" title="Encoder zastępczy (BHL-58): rozmiar i czas jak w SPEC.md, dźwięk to jeszcze nie ggwave">
              sygnał próbny
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
