import { useEffect, useState } from 'react';
import type { RegionState } from '@fala/protocol';

type SignSummary = Awaited<ReturnType<Window['fala']['signBroadcast']>>;

export function useSigning() {
  const [unlocked, setUnlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [last, setLast] = useState<Extract<SignSummary, { ok: true }> | null>(null);

  useEffect(() => {
    void window.fala.keyStatus().then(setUnlocked);
  }, []);

  async function run<T>(task: () => Promise<T>): Promise<T | undefined> {
    setBusy(true);
    setError(null);
    try {
      return await task();
    } catch {
      setError('Proces główny nie odpowiada. Uruchom konsolę ponownie.');
      return undefined;
    } finally {
      setBusy(false);
    }
  }

  return {
    unlocked,
    busy,
    error,
    last,
    unlock: async (password: string) => {
      const r = await run(() => window.fala.unlockKey(password));
      if (!r) return;
      setUnlocked(r.ok);
      if (!r.ok) setError(r.reason);
    },
    lock: async () => {
      await run(() => window.fala.lockKey());
      setUnlocked(false);
      setLast(null);
    },
    sign: async (state: RegionState) => {
      const r = await run(() => window.fala.signBroadcast(state));
      if (!r) return;
      if (r.ok) setLast(r);
      else setError(r.reason);
    },
  };
}
