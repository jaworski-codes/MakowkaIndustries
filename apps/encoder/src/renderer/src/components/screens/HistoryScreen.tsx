import { HistoryList } from '../organisms/HistoryList';

export function HistoryScreen() {
  return (
    <main className="history-screen">
      <div className="stack">
        <h1 style={{ fontSize: 28, letterSpacing: -0.5 }}>Historia nadań</h1>
        <p className="section-sub">Każda pozycja to jeden podpisany stan rejonu. Nowszy stan zastępuje poprzedni w telefonach, a po terminie ważności telefon przenosi go do historii.</p>
      </div>
      <HistoryList />
    </main>
  );
}
