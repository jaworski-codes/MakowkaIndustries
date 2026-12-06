import { useCallback, useMemo, useState } from 'react';
import type { PointKind } from '@fala/tokens';
import type { LatLon } from '@fala/protocol';
import { useConsole } from '../../state/ConsoleState';
import { fitsOnAir } from '../../domain/airtime';
import { kindOf, positionOf, type ConsolePoint } from '../../domain/points';
import { useEscape } from '../../hooks/useEscape';
import { PinPalette } from '../organisms/PinPalette';
import { MapView, type MapPinData } from '../organisms/MapView';
import { PointDialog } from '../organisms/PointDialog';
import { PointList } from '../organisms/PointList';

type Dialog = { kind: PointKind; position: LatLon; initial?: ConsolePoint } | null;

const inactive = (p: ConsolePoint) => p.status === 'closed' || p.status === 'empty';

export function PointsScreen() {
  const { draft, upsertPoint, removePoint } = useConsole();
  const [placing, setPlacing] = useState<PointKind | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [focus, setFocus] = useState<LatLon | null>(null);
  const stopPlacing = useCallback(() => setPlacing(null), []);
  useEscape(stopPlacing, placing !== null);

  const selectedId = dialog?.initial?.id;
  const pins = useMemo<MapPinData[]>(
    () =>
      draft.points.map((p) => ({
        id: p.id,
        kind: kindOf(p.type)!,
        position: positionOf(p),
        variant: p.id === selectedId ? 'selected' : inactive(p) ? 'inactive' : 'live',
      })),
    [draft.points, selectedId],
  );

  const openPoint = (id: string) => {
    const p = draft.points.find((q) => q.id === id);
    if (!p) return;
    const position = positionOf(p);
    setFocus(position);
    setDialog({ kind: kindOf(p.type)!, position, initial: p });
  };

  const save = (p: ConsolePoint): string | null => {
    const points = draft.points.some((q) => q.id === p.id) ? draft.points.map((q) => (q.id === p.id ? p : q)) : [...draft.points, p];
    if (!fitsOnAir({ ...draft, points })) return 'Stan rejonu nie mieści się w 15 ramkach. Usuń część punktów albo komunikatów.';
    upsertPoint(p);
    setDialog(null);
    return null;
  };

  return (
    <main className="console">
      <PinPalette placing={placing} onPickKind={(k) => setPlacing(placing === k ? null : k)} />
      <MapView
        pins={pins}
        picking={placing !== null}
        focus={focus}
        onPick={(position) => {
          if (!placing) return;
          setDialog({ kind: placing, position });
          setPlacing(null);
        }}
        onDrop={(kind, position) => setDialog({ kind, position })}
        onPinClick={openPoint}
      >
        {dialog && (
          <PointDialog
            key={dialog.initial?.id ?? `new-${dialog.position.lat}-${dialog.position.lon}`}
            kind={dialog.kind}
            position={dialog.position}
            initial={dialog.initial}
            onCancel={() => setDialog(null)}
            onRemove={(id) => {
              removePoint(id);
              setDialog(null);
            }}
            onSubmit={save}
          />
        )}
      </MapView>
      <PointList onSelect={openPoint} />
    </main>
  );
}
