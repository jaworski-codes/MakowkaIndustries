import { useEffect, useState } from 'react';
import type { PointKind } from '@fala/tokens';
import type { LatLon, RegionPoint } from '../../domain/state';
import { useConsole } from '../../state/ConsoleState';
import { ConsoleLayout } from '../templates/ConsoleLayout';
import { PinPalette } from '../organisms/PinPalette';
import { MapView } from '../organisms/MapView';
import { PointDialog } from '../organisms/PointDialog';
import { PointList } from '../organisms/PointList';
import { useEscape } from './useEscape';
import { useMapLayers } from './useMapLayers';

export type PointIntent = { kind: PointKind; position?: LatLon } | null;

type Dialog = { kind: PointKind; position: LatLon; initial?: RegionPoint } | null;

export function PointsScreen({ intent, onIntentHandled }: { intent: PointIntent; onIntentHandled: () => void }) {
  const { draft, onAir, upsertPoint, removePoint } = useConsole();
  const [placing, setPlacing] = useState<PointKind | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [focus, setFocus] = useState<LatLon | null>(null);
  const { pins, toggles, setToggles } = useMapLayers(dialog?.initial?.id);

  useEffect(() => {
    if (!intent) return;
    if (intent.position) setDialog({ kind: intent.kind, position: intent.position });
    else setPlacing(intent.kind);
    onIntentHandled();
  }, [intent, onIntentHandled]);

  useEscape(() => setPlacing(null), placing !== null);

  const findPoint = (id: string) => draft.points.find((p) => p.id === id) ?? onAir?.state.points.find((p) => p.id === id);

  const openPoint = (id: string) => {
    const p = findPoint(id);
    if (!p) return;
    setFocus(p.position);
    setDialog({ kind: p.kind, position: p.position, initial: p });
  };

  return (
    <ConsoleLayout
      left={<PinPalette placing={placing} onPickKind={(k) => setPlacing(placing === k ? null : k)} toggles={toggles} onToggles={setToggles} />}
      map={
        <MapView
          pins={pins}
          showInactive={toggles.inactive}
          showStreetNames={toggles.streetNames}
          picking={!!placing}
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
              onSubmit={(p) => {
                upsertPoint(p);
                setDialog(null);
              }}
            />
          )}
        </MapView>
      }
      right={<PointList onSelect={openPoint} />}
    />
  );
}
