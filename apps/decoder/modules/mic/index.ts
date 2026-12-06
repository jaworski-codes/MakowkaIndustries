import { NativeModule, requireNativeModule } from 'expo';

type MicEvents = {
  onLevel: (event: { db: number }) => void;
  onFrame: (event: { bytes: number[] }) => void;
  /** ggwave heard a transmission but could not decode it (counts as a lost frame). */
  onUndecoded: () => void;
};

declare class MicModule extends NativeModule<MicEvents> {
  requestPermission(): Promise<boolean>;
  /** `record`: also save the 48 kHz input as a WAV in the app's Documents (visible in Finder). */
  start(record: boolean): Promise<void>;
  stop(): void;
}

export const Mic = requireNativeModule<MicModule>('Mic');
