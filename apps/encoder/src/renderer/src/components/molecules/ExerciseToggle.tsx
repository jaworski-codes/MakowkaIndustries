export function ExerciseToggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={`exercise-toggle ${checked ? 'on' : ''}`}>
      <span className="stack" style={{ gap: 2 }}>
        <span className="exercise-title">Tryb ćwiczeń</span>
        <span className="field-hint">{checked ? 'Telefony pokażą każdy komunikat z napisem ĆWICZENIA.' : 'Wyłączony: komunikaty są prawdziwe.'}</span>
      </span>
      <input className="sw" type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}
