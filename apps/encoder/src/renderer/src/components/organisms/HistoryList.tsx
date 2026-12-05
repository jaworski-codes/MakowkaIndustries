import { useConsole } from '../../state/ConsoleState';

const time = (t: number) => new Date(t).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
const date = (t: number) => new Date(t).toLocaleDateString('pl-PL', { day: '2-digit', month: '2-digit' });

export function HistoryList() {
  const { history, onAir } = useConsole();
  if (history.length === 0)
    return (
      <p className="empty">
        Jeszcze nic nie nadano. Każde kliknięcie „Nadaj stan rejonu” (na ekranie Punkty albo Komunikaty) doda tu wiersz: godzinę, numer
        wiadomości, rozmiar i ważność.
      </p>
    );
  const now = Date.now();
  return (
    <table className="history-table">
      <thead>
        <tr>
          <th>Wydana</th>
          <th>ID</th>
          <th>Treść</th>
          <th>Rozmiar</th>
          <th>Ważna do</th>
          <th>Stan</th>
        </tr>
      </thead>
      <tbody>
        {history.map((h) => (
          <tr key={h.messageId + '-' + h.issuedAt}>
            <td className="num">
              {date(h.issuedAt)} {time(h.issuedAt)}
            </td>
            <td className="num">#{h.messageId}</td>
            <td>
              {h.alerts} kom. · {h.points} pkt{h.state.exercise && ' · ĆWICZENIA'}
            </td>
            <td className="num">
              {h.estimate.airBytes} B · {h.estimate.frames} {h.estimate.frames === 1 ? 'ramka' : 'ramki'} ·{' '}
              {h.estimate.seconds.toLocaleString('pl-PL')} s
            </td>
            <td className="num">{time(h.validUntil)}</td>
            <td>
              <span className="chip">
                {onAir?.messageId === h.messageId && onAir.issuedAt === h.issuedAt ? 'Bieżący' : h.validUntil > now ? 'Zastąpiony' : 'Wygasł'}
              </span>{' '}
              <span className="chip mock" title="Encoder zastępczy: dźwięk nie niesie jeszcze prawdziwych danych (BHL-58)">
                sygnał próbny
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
