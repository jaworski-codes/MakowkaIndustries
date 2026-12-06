import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { RegionState } from '@fala/protocol';
import { EMPTY_STATE } from '../domain/region';

type ConsoleState = {
  draft: RegionState;
  setAlerts: (codes: number[]) => void;
  setDrill: (on: boolean) => void;
};

// Bump the version when the stored shape changes, so an older draft is dropped instead of crashing the UI.
const DRAFT_KEY = 'fala.v3.draft';

function loadDraft(): RegionState {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return EMPTY_STATE;
    const { alerts, drill } = JSON.parse(raw) as Partial<RegionState>;
    return {
      ...EMPTY_STATE,
      alerts: Array.isArray(alerts) ? alerts.filter(Number.isInteger) : [],
      drill: drill === true,
    };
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
