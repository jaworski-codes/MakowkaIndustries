import { NativeModule, requireNativeModule } from 'expo';

type MicEvents = {
  onLevel: (event: { db: number }) => void;
};

declare class MicModule extends NativeModule<MicEvents> {
  requestPermission(): Promise<boolean>;
  start(): Promise<void>;
  stop(): void;
}

export const Mic = requireNativeModule<MicModule>('Mic');
