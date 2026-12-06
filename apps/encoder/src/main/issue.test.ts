import { describe, expect, it } from 'vitest';
import { nextIssue, parseIssueRecord } from './issue';

const T = 1_796_558_400; // a whole minute

describe('nextIssue', () => {
  it('starts at ID 0 with the current minute', () => {
    expect(nextIssue(undefined, T + 42)).toEqual({ ok: true, messageId: 0, issuedAt: T, clockBehind: false });
  });

  it('bumps the ID and follows the clock', () => {
    expect(nextIssue({ messageId: 7, issuedAt: T }, T + 125)).toEqual({ ok: true, messageId: 8, issuedAt: T + 120, clockBehind: false });
  });

  it('wraps the u16 counter', () => {
    expect(nextIssue({ messageId: 0xffff, issuedAt: T }, T)).toMatchObject({ ok: true, messageId: 0 });
  });

  it('never moves the issue time back and warns when the clock is behind', () => {
    expect(nextIssue({ messageId: 3, issuedAt: T }, T - 200)).toEqual({ ok: true, messageId: 4, issuedAt: T, clockBehind: true });
  });

  it('refuses to sign when the clock is more than 300 s behind', () => {
    expect(nextIssue({ messageId: 3, issuedAt: T }, T - 301)).toEqual({ ok: false, behindMinutes: 6 });
  });

  it('accepts exactly 300 s behind', () => {
    expect(nextIssue({ messageId: 3, issuedAt: T }, T - 300)).toMatchObject({ ok: true, issuedAt: T, clockBehind: true });
  });
});

describe('parseIssueRecord', () => {
  it('reads a valid record', () => {
    expect(parseIssueRecord({ messageId: 5, issuedAt: T })).toEqual({ messageId: 5, issuedAt: T });
  });

  it.each([null, 'x', {}, { messageId: -1, issuedAt: T }, { messageId: 0x10000, issuedAt: T }, { messageId: 1.5, issuedAt: T }, { messageId: 1 }])(
    'rejects %j',
    (raw) => expect(parseIssueRecord(raw)).toBeNull(),
  );
});
