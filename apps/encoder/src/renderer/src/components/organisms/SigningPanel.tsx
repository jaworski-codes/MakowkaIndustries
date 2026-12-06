import { useState, type FormEvent } from 'react';
import { useConsole } from '../../state/ConsoleState';
import { useSigning } from '../../hooks/useSigning';
import { toRegionState } from '../../domain/points';
import { Button } from '../atoms/Button';
import { ErrorList, Field, TextInput } from '../atoms/Field';

const time = (unix: number) => new Date(unix * 1000).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
const framesWord = (n: number) => (n === 1 ? 'ramka' : n < 5 ? 'ramki' : 'ramek');

export function SigningPanel() {
  const { draft } = useConsole();
  const { unlocked, busy, error, last, unlock, lock, sign } = useSigning();
  const [password, setPassword] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const typed = password;
    setPassword('');
    void unlock(typed);
  };

  return (
    <section className="signing" aria-label="Klucz podpisu">
      <h2 className="section-title">Klucz podpisu</h2>
      {unlocked ? (
        <>
          <p className="section-sub">Klucz demo odblokowany. Każda podpisana wiadomość dostaje nowe ID i jest ważna 60 minut.</p>
          <div className="signing-actions">
            <Button icon="send" disabled={busy} onClick={() => void sign(toRegionState(draft))}>
              Podpisz stan rejonu
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => void lock()}>
              Zablokuj klucz
            </Button>
          </div>
          {last && (
            <p className="signing-result" role="status">
              Podpisano wiadomość nr {last.messageId}: {last.frames} {framesWord(last.frames)}, wydana {time(last.issuedAt)}, ważna do{' '}
              {time(last.validUntil)}.
            </p>
          )}
          {last?.clockBehind && (
            <p className="signing-warning" role="alert">
              Zegar komputera cofnął się za ostatnią wiadomość. Czas wydania został przy poprzednim, sprawdź zegar.
            </p>
          )}
        </>
      ) : (
        <form className="stack" style={{ gap: 10 }} onSubmit={submit}>
          <p className="section-sub">Bez odblokowanego klucza konsola niczego nie podpisze ani nie nada.</p>
          <Field label="Hasło do klucza">
            <TextInput type="password" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Button type="submit" variant="secondary" disabled={busy || password.length === 0}>
            {busy ? 'Odblokowuję…' : 'Odblokuj klucz'}
          </Button>
        </form>
      )}
      <ErrorList errors={error ? [error] : []} />
    </section>
  );
}
