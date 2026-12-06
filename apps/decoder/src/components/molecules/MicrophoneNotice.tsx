import { StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '../../hooks/useLanguage';
import { colors, fontSizes, radii, spacing } from '../../theme/tokens';
import { Button } from '../atoms/Button';

type Props = {
  reason: 'denied' | 'error';
  onOpenSettings: () => void;
  onDismiss: () => void;
};

export function MicrophoneNotice({ reason, onOpenSettings, onDismiss }: Props) {
  const { t } = useLanguage();
  const copy =
    reason === 'denied'
      ? { title: t.micDeniedTitle, description: t.micDeniedDescription }
      : { title: t.micErrorTitle, description: t.micErrorDescription };
  return (
    <View style={styles.card} accessibilityRole="alert">
      <Text style={styles.title}>{copy.title}</Text>
      <Text style={styles.description}>{copy.description}</Text>
      <View style={styles.actions}>
        {reason === 'denied' ? (
          <>
            <Button label={t.openSettings} onPress={onOpenSettings} />
            <Button label={t.close} variant="secondary" onPress={onDismiss} />
          </>
        ) : (
          <Button label={t.close} variant="secondary" onPress={onDismiss} />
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
