import { describe, expect, it } from 'vitest';
import { ALERTS, groupByTopic, toneOf, topicOf } from './alerts';

describe('alert topics', () => {
  it('every dictionary alert lands in exactly one group, in dictionary order', () => {
    const groups = groupByTopic(ALERTS);
    expect(groups.flatMap((g) => g.alerts)).toHaveLength(ALERTS.length);
    expect(groups[0]!.name).toBe('Ogólne');
  });

  it('the air raid alarm has its own red topic, other codes follow their high byte', () => {
    expect(topicOf(0x0a01)).toEqual({ name: 'Alarm', tone: 'danger' });
    expect(topicOf(0x0a02).name).toBe('Inne');
    expect(toneOf(0x0302)).toBe('danger');
    expect(toneOf(0x0201)).toBe('stayHome');
    expect(topicOf(0xff01)).toEqual({ name: 'Inne', tone: 'neutral' });
  });
});
