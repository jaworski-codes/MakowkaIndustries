import { MAX_ALERTS } from '@fala/protocol';
import { useConsole } from '../../state/ConsoleState';
import { useBroadcastState } from '../../state/BroadcastState';
import { ALERT_RADII } from '../../domain/region';
import { AlertDictionary } from '../organisms/AlertDictionary';
import { AlertList } from '../organisms/AlertList';
import { SigningPanel } from '../organisms/SigningPanel';
import { PhonePreview } from '../molecules/PhonePreview';

export function MessagesScreen() {
  const { draft, setAlerts } = useConsole();
  const { onAir } = useBroadcastState().broadcast;
  const radius = ALERT_RADII.find((r) => r.r === draft.alertRadius);
  const reach = !radius || radius.r === 0 ? 'Zasięg: 20 km od środka rejonu' : radius.r === 127 ? 'Zasięg: cała Polska' : `Zasięg: ${radius.label} od środka rejonu`;

  return (
    <main className="console">
      <AlertDictionary
        chosen={draft.alerts}
        full={draft.alerts.length >= MAX_ALERTS}
        onPick={(code) => setAlerts([...draft.alerts, code])}
      />
      <AlertList />
      <aside className="side right" aria-label="Podgląd i nadawanie">
        <div className="side-body">
          <h2 className="section-title">Na telefonach</h2>
          <PhonePreview alerts={draft.alerts} drill={draft.drill} reach={reach} onAir={onAir} />
          <SigningPanel />
        </div>
      </aside>
    </main>
  );
}
