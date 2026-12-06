import { useState, type FormEvent } from 'react';
import { DEFAULT_REPEATS } from '../../domain/airtime';
import { useBroadcastState } from '../../state/BroadcastState';
import { Button } from '../atoms/Button';
import { ErrorList, Field, TextInput } from '../atoms/Field';

const time = (unix: number) => new Date(unix * 1000).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
const framesWord = (n: number) => (n === 1 ? 'ramka' : n < 5 ? 'ramki' : 'ramek');

export function SigningPanel() {
  const { signing, broadcast } = useBroadcastState();
  const { unlocked, forged, busy, unlock, lock, toggleForged } = signing;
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
    <section className={`signing ${unlocked && forged ? 'forged' : ''}`} aria-label="Nadawanie">
      <h2 className="section-title">Nadawanie</h2>
      {unlocked ? (
        <>
          <div className="signing-key">
            <p className="signing-key-name" role="status">
              {forged ? 'Klucz: podróbka. Telefony odrzucą tę wiadomość.' : 'Klucz: prawdziwy (nadawca demo)'}
            </p>
            <Button variant="secondary" disabled={busy || onAir !== null || starting} onClick={() => void toggleForged()}>
              {forged ? 'Wróć do prawdziwego klucza' : 'Podmień na podróbkę'}
            </Button>
            <p className="section-sub">Tylko w wersji na prezentację: pokazuje, że telefon odrzuca podrobiony komunikat.</p>
          </div>
          <p className="section-sub">
            „Nadaj {DEFAULT_REPEATS}×” podpisuje stan rejonu i nadaje go {DEFAULT_REPEATS} razy przez głośnik. W pętli konsola nadaje
            do zatrzymania, a po zmianie stanu albo gdy zostaje mniej niż 15 minut ważności podpisuje nową wiadomość z nowym ID.
          </p>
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
              {!onAir ? 'Nadano' : mode === 'loop' ? 'Nadaję w pętli' : 'Nadaję'} {last.forged ? 'podróbkę' : 'wiadomość'} nr {last.messageId}: {last.frames}{' '}
              {framesWord(last.frames)}, wydana {time(last.issuedAt)}, ważna do {time(last.validUntil)}.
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
