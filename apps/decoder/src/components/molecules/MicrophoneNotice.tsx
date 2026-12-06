import { StyleSheet, Text, View } from 'react-native';
import { useT } from '../../i18n';
import { colors, fontSizes, radii, spacing } from '../../theme/tokens';
import { Button } from '../atoms/Button';

type Props = {
  reason: 'denied' | 'error';
  onOpenSettings: () => void;
  onDismiss: () => void;
};

export function MicrophoneNotice({ reason, onOpenSettings, onDismiss }: Props) {
  const { microphone } = useT();
  const denied = reason === 'denied';
  return (
    <View style={styles.card} accessibilityRole="alert">
      <Text style={styles.title}>{denied ? microphone.deniedTitle : microphone.errorTitle}</Text>
      <Text style={styles.description}>{denied ? microphone.deniedDescription : microphone.errorDescription}</Text>
      <View style={styles.actions}>
        {denied ? (
          <>
            <Button label={microphone.openSettings} onPress={onOpenSettings} />
            <Button label={microphone.close} variant="secondary" onPress={onDismiss} />
          </>
        ) : (
          <Button label={microphone.close} variant="secondary" onPress={onDismiss} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.s,
    padding: spacing.l,
    paddingBottom: spacing.xl,
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.card + 6,
    borderTopRightRadius: radii.card + 6,
  },
  title: {
    fontSize: fontSizes.title,
    fontWeight: '600',
    color: colors.text,
  },
  description: {
    fontSize: fontSizes.body,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  actions: {
    marginTop: spacing.s,
    flexDirection: 'row',
    gap: spacing.s,
  },
});
