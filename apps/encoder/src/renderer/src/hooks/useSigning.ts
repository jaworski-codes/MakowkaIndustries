import { useEffect, useState } from 'react';

export function useSigning() {
  const [unlocked, setUnlocked] = useState(false);
  const [forged, setForged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void window.fala.keyStatus().then(setUnlocked);
    void window.fala.keyForged().then(setForged);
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
    forged,
    busy,
    error,
    unlock: async (password: string) => {
      const r = await run(() => window.fala.unlockKey(password));
      if (!r) return;
      setUnlocked(r.ok);
      setForged(false);
      if (!r.ok) setError(r.reason);
    },
    lock: async () => {
      await run(() => window.fala.lockKey());
      setUnlocked(false);
      setForged(false);
    },
    toggleForged: async () => {
      const r = await run(() => window.fala.setKeyForged(!forged));
      if (r !== undefined) setForged(r);
    },
  };
}
