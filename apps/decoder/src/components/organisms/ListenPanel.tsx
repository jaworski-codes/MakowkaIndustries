import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { FrameListener, listen } from '../../audio/listen';
import { useMicrophone } from '../../hooks/useMicrophone';
import { spacing } from '../../theme/tokens';
import { ListenButton } from '../molecules/ListenButton';
import { MicrophoneNotice } from '../molecules/MicrophoneNotice';

type Props = {
  onFrame: FrameListener;
};

export function ListenPanel({ onFrame }: Props) {
  const mic = useMicrophone();
  const listening = mic.status === 'listening';

  useEffect(() => (listening ? listen(onFrame) : undefined), [listening, onFrame]);

  if (mic.status === 'denied' || mic.status === 'error') {
    return (
      <View style={styles.notice}>
        <MicrophoneNotice reason={mic.status} onOpenSettings={mic.openSettings} onDismiss={mic.dismiss} />
      </View>
    );
  }

  return (
    <View style={styles.button}>
      <ListenButton
        listening={listening}
        busy={mic.status === 'starting'}
        level={mic.level}
        onPress={listening ? mic.stop : mic.start}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    position: 'absolute',
    right: 14,
    bottom: spacing.xl,
  },
  notice: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
});
