import { useState, type FormEvent } from 'react';
import { DEFAULT_REPEATS } from '../../domain/airtime';
import { VALIDITY_OPTIONS, type ValidMinutes } from '../../domain/validity';
import { useBroadcastState } from '../../state/BroadcastState';
import { Button } from '../atoms/Button';
import { ErrorList, Field, Segmented, TextInput } from '../atoms/Field';

const time = (unix: number) => new Date(unix * 1000).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
const framesWord = (n: number) => (n === 1 ? 'ramka' : n < 5 ? 'ramki' : 'ramek');

export function SigningPanel() {
  const { signing, broadcast, validMinutes, setValidMinutes } = useBroadcastState();
  const { unlocked, busy, unlock, lock } = signing;
  const { onAir, mode, last, starting, start, stop } = broadcast;
  const [password, setPassword] = useState('');
  const errors = [signing.error, broadcast.error].filter((e): e is string => e !== null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const typed = password;
    setPassword('');
    void unlock(typed);
  };

  return (
    <section className="signing" aria-label="Nadawanie">
      <h2 className="section-title">Nadawanie</h2>
      {unlocked ? (
        <>
          <p className="section-sub">
            „Nadaj {DEFAULT_REPEATS}×” podpisuje stan rejonu i nadaje go {DEFAULT_REPEATS} razy przez głośnik. W pętli konsola nadaje
            do zatrzymania, a po zmianie stanu lub ważności albo tuż przed końcem ważności podpisuje nową wiadomość z nowym ID.
          </p>
          <div className="field">
            <span className="field-label">Ważność wiadomości</span>
            <Segmented
              label="Ważność wiadomości"
              options={VALIDITY_OPTIONS.map((o) => ({ value: String(o.minutes), label: o.label }))}
              value={String(validMinutes)}
              onChange={(v) => setValidMinutes(Number(v) as ValidMinutes)}
            />
            <span className="field-hint">
              Tak długo telefon pokazuje stan bez kolejnego nadania. Im dłuższa ważność, tym dłużej stare nagranie może udawać aktualny stan.
            </span>
          </div>
          <div className="signing-actions">
            {onAir || starting ? (
              <Button icon="close" onClick={stop}>
                {starting ? 'Podpisuję… (anuluj)' : 'Zatrzymaj nadawanie'}
              </Button>
            ) : (
              <>
                <Button icon="radio" disabled={busy} onClick={() => void start('twice')}>
                  Nadaj {DEFAULT_REPEATS}×
                </Button>
                <Button variant="secondary" disabled={busy} onClick={() => void start('loop')}>
                  Nadawaj w pętli
                </Button>
              </>
            )}
            <Button variant="secondary" disabled={busy} onClick={() => void lock()}>
              Zablokuj klucz
            </Button>
          </div>
          {last && (
            <p className="signing-result" role="status">
              {!onAir ? 'Nadano' : mode === 'loop' ? 'Nadaję w pętli' : 'Nadaję'} wiadomość nr {last.messageId}: {last.frames} {framesWord(last.frames)}, wydana{' '}
              {time(last.issuedAt)}, ważna do {time(last.validUntil)}.
            </p>
          )}
          {last?.clockBehind && (
            <p className="signing-warning" role="alert">
              Zegar komputera cofnął się za ostatnią wiadomość. Czas wydania został przy poprzednim, sprawdź zegar.
            </p>
          )}
        </>
      ) : (
        <form className="signing-form" onSubmit={submit}>
          <p className="section-sub">Bez odblokowanego klucza konsola niczego nie podpisze ani nie nada.</p>
          <Field label="Hasło do klucza">
            <TextInput type="password" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Button type="submit" variant="secondary" disabled={busy || password.length === 0}>
            {busy ? 'Odblokowuję…' : 'Odblokuj klucz'}
          </Button>
        </form>
      )}
      <ErrorList errors={errors} />
    </section>
  );
}
