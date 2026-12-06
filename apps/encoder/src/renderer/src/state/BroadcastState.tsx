import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { toRegionState } from '../domain/points';
import { useBroadcast } from '../hooks/useBroadcast';
import { useSigning } from '../hooks/useSigning';
import { useConsole } from './ConsoleState';

type BroadcastState = { signing: ReturnType<typeof useSigning>; broadcast: ReturnType<typeof useBroadcast> };

const Ctx = createContext<BroadcastState | null>(null);

// Above the screens, so switching tabs neither stops the broadcast nor forgets the unlocked key.
export function BroadcastProvider({ children }: { children: ReactNode }) {
  const { draft } = useConsole();
  const state = useMemo(() => toRegionState(draft), [draft]);
  const signing = useSigning();
  const broadcast = useBroadcast(state, signing.unlocked);
  return <Ctx.Provider value={{ signing, broadcast }}>{children}</Ctx.Provider>;
}

export function useBroadcastState(): BroadcastState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useBroadcastState outside BroadcastProvider');
  return v;
}
