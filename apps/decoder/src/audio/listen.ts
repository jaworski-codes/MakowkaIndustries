import { toHex } from '@fala/protocol';
import { Mic } from '../../modules/mic';

export type FrameListener = (frame: Uint8Array) => void;

/** Calls `onFrame` with the bytes of every ggwave transmission the microphone hears. Returns a function that stops. */
export function listen(onFrame: FrameListener): () => void {
  const frames = Mic.addListener('onFrame', ({ bytes }) => {
    const frame = Uint8Array.from(bytes);
    // BHL-90 loss bench parses these lines from the Metro log.
    console.log(`[fala] frame ${new Date().toISOString()} ${toHex(frame)}`);
    onFrame(frame);
  });
  const undecoded = Mic.addListener('onUndecoded', () => {
    console.log(`[fala] undecoded ${new Date().toISOString()}`);
  });
  return () => {
    frames.remove();
    undecoded.remove();
  };
}
