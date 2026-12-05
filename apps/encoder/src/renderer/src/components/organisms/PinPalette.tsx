import { pointKinds, type PointKind } from '@fala/tokens';
import { PinCard } from '../molecules/PinCard';
import { Switch } from '../atoms/Field';
import { DEMO_REGION } from '../../domain/region';

export type LayerToggles = { inactive: boolean; streetNames: boolean };

type Props = {
  placing: PointKind | null;
  onPickKind: (kind: PointKind) => void;
  toggles: LayerToggles;
  onToggles: (t: LayerToggles) => void;
};

export function PinPalette({ placing, onPickKind, toggles, onToggles }: Props) {
  return (
    <aside className="side left" aria-label="Pinezki">
      <div className="stack">
        <h2 className="section-title">Pinezki</h2>
        <p className="section-sub">Przeciągnij na mapę albo kliknij i wskaż miejsce.</p>
      </div>
      <div className="grid-2">
        {(Object.keys(pointKinds) as PointKind[]).map((k) => (
          <PinCard key={k} kind={k} active={placing === k} onPick={onPickKind} />
        ))}
      </div>
      <div className="stack divider" style={{ gap: 2 }}>
        <h2 style={{ fontSize: 15, marginBottom: 4 }}>Na mapie</h2>
        <Switch label="Punkty nieczynne" checked={toggles.inactive} onChange={(inactive) => onToggles({ ...toggles, inactive })} />
        <Switch label="Nazwy ulic" checked={toggles.streetNames} onChange={(streetNames) => onToggles({ ...toggles, streetNames })} />
      </div>
      <p className="footnote">
        Rejon: {DEMO_REGION.name} (przykład), do 20 km od środka. Mapa offline, telefony mają ten sam wycinek.
      </p>
    </aside>
  );
}
