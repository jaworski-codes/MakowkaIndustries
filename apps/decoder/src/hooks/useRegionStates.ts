import { useCallback, useEffect, useReducer, useRef } from 'react';
import { Receiver, type ReceivedState } from '@fala/protocol';
import { nowSeconds } from '../audio/clock';
import type { FrameListener } from '../audio/listen';
import { trustedKeys } from '../data/trustedKeys';

export type HistoryEntry = {
  id: string;
  received: ReceivedState;
  endedAt: number;
  reason: 'replaced' | 'expired';
  endedAlerts: number[];
};

export type RegionStates = {
  regions: ReceivedState[];
  history: HistoryEntry[];
  receivedAt: number | null;
  onFrame: FrameListener;
};

type State = { regions: ReceivedState[]; history: HistoryEntry[]; receivedAt: number | null };
type Action = { type: 'received'; received: ReceivedState; now: number } | { type: 'tick'; now: number };

const expiryCheckMs = 15_000;

export function useRegionStates(): RegionStates {
  const receiver = useRef<Receiver | null>(null);
  const [state, dispatch] = useReducer(reduce, { regions: [], history: [], receivedAt: null });

  useEffect(() => {
    const id = setInterval(() => dispatch({ type: 'tick', now: nowSeconds() }), expiryCheckMs);
    return () => clearInterval(id);
  }, []);

  // TODO: persist markers and shown states in one write (SPEC "Odbiór" step 4, THREATS T13).
  const onFrame = useCallback((frame: Uint8Array) => {
    receiver.current ??= new Receiver({ trustedKeys });
    const now = nowSeconds();
    const result = receiver.current.push(frame, now);
    if (result.kind === 'state') dispatch({ type: 'received', received: result.received, now });
  }, []);

  return { ...state, onFrame };
}

function reduce(state: State, action: Action): State {
  const next = expire(state, action.now);
  if (action.type === 'tick') return next;

  const { received } = action;
  const previous = next.regions.find((region) => region.regionKey === received.regionKey);
  const regions = [...next.regions.filter((region) => region !== previous), received];
  if (!previous) return { ...next, regions, receivedAt: action.now };

  const endedAlerts = previous.state.alerts.filter((code) => !received.state.alerts.includes(code));
  return {
    regions,
    history: [toHistory(previous, received.issuedAt, 'replaced', endedAlerts), ...next.history],
    receivedAt: action.now,
  };
}

function expire(state: State, now: number): State {
  const expired = state.regions.filter((region) => region.validUntil <= now);
  if (expired.length === 0) return state;
  return {
    ...state,
    regions: state.regions.filter((region) => region.validUntil > now),
    history: [
      ...expired.map((region) => toHistory(region, region.validUntil, 'expired', region.state.alerts)),
      ...state.history,
    ],
  };
}

function toHistory(
  received: ReceivedState,
  endedAt: number,
  reason: HistoryEntry['reason'],
  endedAlerts: number[],
): HistoryEntry {
  return { id: `${received.regionKey}:${received.messageId}`, received, endedAt, reason, endedAlerts };
}
