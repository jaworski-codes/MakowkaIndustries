import { Assembler } from './assembler';
import { verify, type Status } from './auth';
import { decodeState, type DecodedRegionState } from './content';
import { isWithinAlertRadius, type LatLon } from './geo';

export interface Marker {
  issuedAt: number; // unix seconds
  messageId: number;
}

export type MarkerOrder = 'newer' | 'same' | 'older';

/** SPEC "Odbiór" step 4: later issue time wins, on a tie the higher message ID. */
export function compareToMarker(marker: Marker | undefined, received: Marker): MarkerOrder {
  if (!marker) return 'newer';
  if (received.issuedAt !== marker.issuedAt) return received.issuedAt > marker.issuedAt ? 'newer' : 'older';
  if (received.messageId !== marker.messageId) return received.messageId > marker.messageId ? 'newer' : 'older';
  return 'same';
}

export function regionKey(keyId: number, regionId: string): string {
  return `${keyId}:${regionId}`;
}

export interface ReceivedState {
  /** `newer`: replaces the current state, may alarm. `same`: already accepted before (e.g. after a restart), show without alarm. */
  order: 'newer' | 'same';
  regionKey: string;
  keyId: number;
  messageId: number;
  issuedAt: number;
  validUntil: number;
  state: DecodedRegionState;
}

export type ReceiveResult =
  | { kind: 'pending' } // frame stored, message not complete (or frame rejected)
  | { kind: 'rejected'; status: Exclude<Status, 'verified'> | 'bad_content' | 'older' }
  | { kind: 'state'; received: ReceivedState };

export interface ReceiverOptions {
  trustedKeys: ReadonlyMap<number, Uint8Array>;
  /** Persisted by the app: newest accepted (issuedAt, messageId) per regionKey. Must survive restarts (THREATS T13). */
  markers?: Map<string, Marker>;
  seen?: Map<string, number>;
}

/** Frames in, verified region states out. The app persists `markers` and the states it shows. */
export class Receiver {
  readonly markers: Map<string, Marker>;
  readonly seen: Map<string, number>;
  private readonly assembler = new Assembler();

  constructor(private readonly opts: ReceiverOptions) {
    this.markers = opts.markers ?? new Map();
    this.seen = opts.seen ?? new Map();
  }

  /** `now` in unix seconds. Never throws. */
  push(frame: Uint8Array, now: number): ReceiveResult {
    const msg = this.assembler.push(frame, now);
    if (!msg) return { kind: 'pending' };

    const v = verify(msg.header, msg.body, this.opts.trustedKeys, now, this.seen);
    if (v.status !== 'verified') return { kind: 'rejected', status: v.status };

    const state = decodeState(v.content!);
    if (!state) return { kind: 'rejected', status: 'bad_content' };

    const key = regionKey(v.keyId!, state.regionId);
    const received = { issuedAt: v.issuedAt!, messageId: msg.header.messageId };
    const order = compareToMarker(this.markers.get(key), received);
    if (order === 'older') return { kind: 'rejected', status: 'older' };
    if (order === 'newer') this.markers.set(key, received);

    return {
      kind: 'state',
      received: { order, regionKey: key, keyId: v.keyId!, ...received, validUntil: v.validUntil!, state },
    };
  }
}

export const MAX_POSITION_AGE_S = 30 * 60;

export interface PhonePosition extends LatLon {
  fixedAt: number; // unix seconds; current GPS fix or the last persisted one
}

/**
 * SPEC "Zasięg alertów": alarm only for a fresh verified state with alerts, never for a drill.
 * A position older than 30 min counts as none; then R = 0 alarms and R > 0 does not.
 */
export function shouldAlarm(r: ReceivedState, phone: PhonePosition | undefined, now: number): boolean {
  if (r.order !== 'newer' || r.state.alerts.length === 0 || r.state.drill) return false;
  if (phone === undefined || now - phone.fixedAt >= MAX_POSITION_AGE_S) return r.state.alertRadius === 0;
  return isWithinAlertRadius(r.state.center, r.state.alertRadius, phone);
}
