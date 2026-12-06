import { CLOCK_TOLERANCE_S } from '@fala/protocol';

export type IssueRecord = { messageId: number; issuedAt: number };

export type IssueResult =
  | { ok: true; messageId: number; issuedAt: number; clockBehind: boolean }
  | { ok: false; reason: string };

// SPEC "Nadawanie": one u16 counter per key, issue time = max(now, last), refuse beyond the clock tolerance.
export function nextIssue(last: IssueRecord | undefined, now: number): IssueResult {
  const nowMinute = Math.floor(now / 60) * 60;
  if (!last) return { ok: true, messageId: 0, issuedAt: nowMinute, clockBehind: false };
  if (last.issuedAt - now > CLOCK_TOLERANCE_S) {
    const minutes = Math.ceil((last.issuedAt - now) / 60);
    return {
      ok: false,
      reason: `Zegar komputera jest ${minutes} min za ostatnią podpisaną wiadomością. Popraw zegar albo świadomie skasuj zapisany czas wydania.`,
    };
  }
  return {
    ok: true,
    messageId: (last.messageId + 1) & 0xffff,
    issuedAt: Math.max(nowMinute, last.issuedAt),
    clockBehind: nowMinute < last.issuedAt,
  };
}

export function parseIssueRecord(raw: unknown): IssueRecord | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { messageId, issuedAt } = raw as Record<string, unknown>;
  if (!Number.isInteger(messageId) || (messageId as number) < 0 || (messageId as number) > 0xffff) return null;
  if (!Number.isInteger(issuedAt) || (issuedAt as number) < 0) return null;
  return { messageId: messageId as number, issuedAt: issuedAt as number };
}
