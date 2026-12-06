import { useCallback, useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { Mic } from '../../modules/mic';

export type MicrophoneStatus = 'idle' | 'starting' | 'listening' | 'denied' | 'error';

export type Microphone = {
  status: MicrophoneStatus;
  level: number;
  start: () => void;
  stop: () => void;
  dismiss: () => void;
  openSettings: () => void;
};

const silenceDb = -60;
// Debug only: writes every listening session to Documents/fala-*.wav (~5.8 MB/min) and never deletes them.
const recordAudio = false;
const loudDb = -10;

export function useMicrophone(): Microphone {
  const [status, setStatus] = useState<MicrophoneStatus>('idle');
  const [level, setLevel] = useState(0);

  useEffect(() => {
    const subscription = Mic.addListener('onLevel', ({ db }) => {
      setLevel(Math.min(1, Math.max(0, (db - silenceDb) / (loudDb - silenceDb))));
    });
    return () => {
      subscription.remove();
      Mic.stop();
    };
  }, []);

  const start = useCallback(() => {
    setStatus('starting');
    (async () => {
      if (!(await Mic.requestPermission())) {
        setStatus('denied');
        return;
      }
      await Mic.start(recordAudio);
      setStatus('listening');
    })().catch((error: unknown) => {
      console.warn('Microphone failed to start', error);
      setStatus('error');
    });
  }, []);

  const stop = useCallback(() => {
    Mic.stop();
    setStatus('idle');
    setLevel(0);
  }, []);

  const dismiss = useCallback(() => setStatus('idle'), []);
  const openSettings = useCallback(() => {
    Linking.openSettings().catch(() => {});
  }, []);

  return { status, level: status === 'listening' ? level : 0, start, stop, dismiss, openSettings };
}
