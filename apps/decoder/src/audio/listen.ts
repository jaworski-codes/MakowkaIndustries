import { toHex } from '@fala/protocol';
import { Mic } from '../../modules/mic';

export type FrameListener = (frame: Uint8Array) => void;

/** Calls `onFrame` with the bytes of every ggwave transmission the microphone hears. Returns a function that stops. */
export function listen(onFrame: FrameListener): () => void {
  // ggwave reports a frame only after its end marker, so the level at that moment is silence:
  // log the loudest level since the previous event instead.
  let peak = -Infinity;
  const takePeak = () => {
    const value = Number.isFinite(peak) ? peak.toFixed(1) : 'none';
    peak = -Infinity;
    return value;
  };

  const levels = Mic.addListener('onLevel', ({ db }) => {
    if (db > peak) peak = db;
  });
  const frames = Mic.addListener('onFrame', ({ bytes }) => {
    const frame = Uint8Array.from(bytes);
    // BHL-90 loss bench parses these lines from the Metro log: hex stays the 4th field, peak dB is appended.
    console.log(`[fala] frame ${new Date().toISOString()} ${toHex(frame)} peak=${takePeak()}`);
    onFrame(frame);
  });
  const undecoded = Mic.addListener('onUndecoded', () => {
    console.log(`[fala] undecoded ${new Date().toISOString()} peak=${takePeak()}`);
  });
  return () => {
    levels.remove();
    frames.remove();
    undecoded.remove();
  };
}
