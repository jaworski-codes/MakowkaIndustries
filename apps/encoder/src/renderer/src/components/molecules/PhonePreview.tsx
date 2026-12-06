import { alertText } from '../../domain/alerts';
import { Icon } from '../atoms/Icon';

type OnAir = { messageId: number; issuedAt: number; validUntil: number };
type Props = { alerts: number[]; drill: boolean; reach: string; onAir: OnAir | null };

const time = (unix: number) => new Date(unix * 1000).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });

// Mirrors the decoder's RegionAlerts card. The verified badge appears only for a message that is signed and on air.
export function PhonePreview({ alerts, drill, reach, onAir }: Props) {
  return (
    <figure className="phone">
      <div className="phone-screen">
        <div className="phone-meta">
          {onAir ? (
            <span className="phone-badge verified">
              <Icon name="check" size={14} />
              Zweryfikowano
            </span>
          ) : (
            <span className="phone-badge unsigned">Jeszcze niepodpisane</span>
          )}
          {drill && <span className="phone-badge drill">ĆWICZENIA</span>}
        </div>
        <p className="phone-time">
          {onAir ? `stan na ${time(onAir.issuedAt)}, ważny do ${time(onAir.validUntil)}` : 'Godzina i ważność pojawią się po nadaniu.'}
        </p>
        {alerts.length === 0 ? (
          <p className="phone-empty">Brak aktywnych alertów w rejonie</p>
        ) : (
          <ol className="plain phone-alerts">
            {alerts.map((code) => (
              <li key={code}>{alertText(code)}</li>
            ))}
          </ol>
        )}
        <p className="phone-foot">{reach}</p>
      </div>
      <figcaption className="field-hint">Tak zobaczą to telefony po kliknięciu „Słuchaj”.</figcaption>
    </figure>
  );
}
