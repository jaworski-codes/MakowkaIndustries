import { describe, expect, it } from 'vitest';
import { MAX_ALERTS } from '@fala/protocol';
import { ALERTS } from './alerts';
import { parseDraft } from './draft';
import { estimate } from './airtime';
import { EMPTY_STATE } from './region';

const codes = ALERTS.map((a) => a.code);

describe('parseDraft', () => {
  it('returns the empty state for missing or broken JSON', () => {
    expect(parseDraft(null)).toEqual(EMPTY_STATE);
    expect(parseDraft('{not json')).toEqual(EMPTY_STATE);
    expect(parseDraft('null')).toEqual(EMPTY_STATE);
    expect(parseDraft('42')).toEqual(EMPTY_STATE);
  });

  it('keeps a valid draft as it was saved', () => {
    const raw = JSON.stringify({ alerts: [codes[2], codes[0]], drill: true });
    expect(parseDraft(raw)).toEqual({ ...EMPTY_STATE, alerts: [codes[2], codes[0]], drill: true });
  });

  it('drops duplicates, unknown and out-of-range codes and caps at MAX_ALERTS', () => {
    const raw = JSON.stringify({
      alerts: [codes[0], codes[0], 70000, -1, 1.5, '0x0101', 0xffff, ...codes.slice(1, MAX_ALERTS + 2)],
      drill: 'yes',
    });
    const draft = parseDraft(raw);
    expect(draft.alerts).toEqual(codes.slice(0, MAX_ALERTS));
    expect(draft.drill).toBe(false);
    expect(() => estimate(draft)).not.toThrow();
  });
});
