import type { ReactNode } from 'react';

export function ConsoleLayout({ left, map, right }: { left: ReactNode; map: ReactNode; right: ReactNode }) {
  return (
    <main className="console">
      {left}
      {map}
      {right}
    </main>
  );
}
