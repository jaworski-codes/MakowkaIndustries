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
  unverifiedAt: number | null;
  dismissUnverified: () => void;
  onFrame: FrameListener;
};

type State = {
  regions: ReceivedState[];
  history: HistoryEntry[];
  receivedAt: number | null;
  unverifiedAt: number | null;
};
type Action =
  | { type: 'received'; received: ReceivedState; now: number }
  | { type: 'unverified'; now: number }
  | { type: 'dismissUnverified'; now: number }
  | { type: 'tick'; now: number };

const expiryCheckMs = 15_000;
const unverifiedNoticeS = 300;

export function useRegionStates(): RegionStates {
  const receiver = useRef<Receiver | null>(null);
  const [state, dispatch] = useReducer(reduce, { regions: [], history: [], receivedAt: null, unverifiedAt: null });

  useEffect(() => {
    const id = setInterval(() => dispatch({ type: 'tick', now: nowSeconds() }), expiryCheckMs);
    return () => clearInterval(id);
  }, []);

  // TODO: persist markers and shown states in one write (SPEC "Receiving" step 4, THREATS T13).
  const onFrame = useCallback((frame: Uint8Array) => {
    receiver.current ??= new Receiver({ trustedKeys });
    const now = nowSeconds();
    const result = receiver.current.push(frame, now);
    if (result.kind === 'state') dispatch({ type: 'received', received: result.received, now });
    // Only a failed signature check is surfaced; repeats, expiry and garbage stay silent (BHL-84 comments).
    if (result.kind === 'rejected' && (result.status === 'invalid' || result.status === 'unknown_sender')) {
      dispatch({ type: 'unverified', now });
    }
  }, []);

  const dismissUnverified = useCallback(() => dispatch({ type: 'dismissUnverified', now: nowSeconds() }), []);

  return { ...state, dismissUnverified, onFrame };
}

function reduce(state: State, action: Action): State {
  const next = expire(state, action.now);
  if (action.type === 'tick') return next;
  if (action.type === 'unverified') return { ...next, unverifiedAt: action.now };
  if (action.type === 'dismissUnverified') return { ...next, unverifiedAt: null };

  const { received } = action;
  const previous = next.regions.find((region) => region.regionKey === received.regionKey);
  const regions = [...next.regions.filter((region) => region !== previous), received];
  if (!previous) return { ...next, regions, receivedAt: action.now };

  const endedAlerts = previous.state.alerts.filter((code) => !received.state.alerts.includes(code));
  return {
    ...next,
    regions,
    history: [toHistory(previous, received.issuedAt, 'replaced', endedAlerts), ...next.history],
    receivedAt: action.now,
  };
}

function expire(state: State, now: number): State {
  if (state.unverifiedAt !== null && now - state.unverifiedAt >= unverifiedNoticeS) {
    state = { ...state, unverifiedAt: null };
  }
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
