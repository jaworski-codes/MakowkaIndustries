import { Mic } from '../../modules/mic';

export type FrameListener = (frame: Uint8Array) => void;

/** Calls `onFrame` with the bytes of every ggwave transmission the microphone hears. Returns a function that stops. */
export function listen(onFrame: FrameListener): () => void {
  const subscription = Mic.addListener('onFrame', ({ bytes }) => onFrame(Uint8Array.from(bytes)));
  return () => subscription.remove();
}
