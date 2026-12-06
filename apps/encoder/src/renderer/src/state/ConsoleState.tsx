import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { EMPTY_STATE } from '../domain/region';
import { parseDraft } from '../domain/draft';
import type { ConsoleDraft, ConsolePoint } from '../domain/points';

type ConsoleState = {
  draft: ConsoleDraft;
  setAlerts: (codes: number[]) => void;
  setDrill: (on: boolean) => void;
  setAlertRadius: (r: number) => void;
  upsertPoint: (p: ConsolePoint) => void;
  removePoint: (id: string) => void;
};

// Bump the version when the stored shape changes, so an older draft is dropped instead of crashing the UI.
const DRAFT_KEY = 'fala.v3.draft';

function loadDraft(): ConsoleDraft {
  try {
    return parseDraft(localStorage.getItem(DRAFT_KEY));
  } catch {
    return EMPTY_STATE;
  }
}

const Ctx = createContext<ConsoleState | null>(null);

export function ConsoleProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState(loadDraft);
  useEffect(() => localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)), [draft]);

  const value = useMemo<ConsoleState>(
    () => ({
      draft,
      setAlerts: (alerts) => setDraft((d) => ({ ...d, alerts })),
      setDrill: (drill) => setDraft((d) => ({ ...d, drill })),
      setAlertRadius: (alertRadius) => setDraft((d) => ({ ...d, alertRadius })),
      upsertPoint: (p) =>
        setDraft((d) => ({
          ...d,
          points: d.points.some((q) => q.id === p.id) ? d.points.map((q) => (q.id === p.id ? p : q)) : [...d.points, p],
        })),
      removePoint: (id) => setDraft((d) => ({ ...d, points: d.points.filter((q) => q.id !== id) })),
    }),
    [draft],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useConsole(): ConsoleState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useConsole outside ConsoleProvider');
  return v;
}
