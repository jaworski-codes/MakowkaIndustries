import { useState } from 'react';
import { pointKinds, type PointKind } from '@fala/tokens';
import type { LatLon, PointStatus } from '@fala/protocol';
import { POINT_STATUSES, buildPoint, slotToTime, type ConsolePoint } from '../../domain/points';
import { Tile } from '../atoms/Tile';
import { Button, IconButton } from '../atoms/Button';
import { ErrorList, Field, Segmented, TextInput } from '../atoms/Field';

type Props = {
  kind: PointKind;
  position: LatLon;
  initial?: ConsolePoint;
  /** Returns an error when the point cannot be saved (e.g. the state no longer fits on air). */
  onSubmit: (p: ConsolePoint) => string | null;
  onRemove: (id: string) => void;
  onCancel: () => void;
};

const STATUS_OPTIONS = (Object.keys(POINT_STATUSES) as PointStatus[]).map((s) => ({ value: s, label: POINT_STATUSES[s].label }));
const initialTime = (p: ConsolePoint | undefined, end: 'from' | 'to') =>
  p?.hours && p.hours !== 'allDay' ? slotToTime(p.hours[end]) : '';

export function PointDialog({ kind, position, initial, onSubmit, onRemove, onCancel }: Props) {
  const meta = pointKinds[kind];
  const [label, setLabel] = useState(initial?.label ?? '');
  const [status, setStatus] = useState<PointStatus>(initial?.status ?? 'open');
  const [hoursFrom, setHoursFrom] = useState(initialTime(initial, 'from'));
  const [hoursTo, setHoursTo] = useState(initialTime(initial, 'to'));
  const [errors, setErrors] = useState<string[]>([]);

  const submit = () => {
    const r = buildPoint({ kind, position, label, status, hoursFrom, hoursTo }, initial?.id ?? crypto.randomUUID());
    if (!r.ok) return setErrors(r.errors);
    const error = onSubmit(r.value);
    if (error) setErrors([error]);
  };

  return (
    <div className="point-dialog" role="dialog" aria-label={meta.label} onKeyDown={(e) => e.key === 'Escape' && onCancel()}>
      <div className="point-dialog-head">
        <Tile icon={meta.icon} color={meta.color} size={36} radius={10} />
        <div className="titles">
          <span className="kicker">{initial ? 'Punkt w rejonie' : 'Nowy punkt'}</span>
          <span className="title">{meta.label}</span>
        </div>
        <IconButton icon="close" label="Zamknij" onClick={onCancel} />
      </div>
      <Field label="Nazwa dla sztabu" hint="Nie leci w eterze. Telefon pokaże typ punktu i miejsce na swojej mapie.">
        <TextInput autoFocus value={label} maxLength={80} placeholder="np. Beczkowóz, ul. Górnośląska 3" onChange={(e) => setLabel(e.target.value)} />
      </Field>
      <div className="field">
        <span className="field-label">Godziny</span>
        <div className="hours-row">
          <TextInput aria-label="Od" placeholder="9" value={hoursFrom} onChange={(e) => setHoursFrom(e.target.value)} />
          <span>–</span>
          <TextInput aria-label="Do" placeholder="17" value={hoursTo} onChange={(e) => setHoursTo(e.target.value)} />
          <span className="field-hint">np. 9 albo 9:30; puste = cała doba</span>
        </div>
      </div>
      <div className="field">
        <span className="field-label">Stan</span>
        <Segmented label="Stan" value={status} onChange={setStatus} options={STATUS_OPTIONS} />
        <span className="field-hint">{POINT_STATUSES[status].hint}</span>
      </div>
      <ErrorList errors={errors} />
      <div className="actions">
        {initial && (
          <Button variant="secondary" size="sm" icon="trash" className="push-left" onClick={() => onRemove(initial.id)}>
            Usuń z rejonu
          </Button>
        )}
        <Button variant="secondary" size="sm" onClick={onCancel}>
          Anuluj
        </Button>
        <Button size="sm" icon="check" onClick={submit}>
          {initial ? 'Zapisz' : 'Dodaj do rejonu'}
        </Button>
      </div>
    </div>
  );
}
