import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useT } from '../../i18n';
import { colors, fontSizes, radii, spacing } from '../../theme/tokens';

type Props = {
  receivedAt: string;
  onDismiss: () => void;
};

export function UnverifiedNotice({ receivedAt, onDismiss }: Props) {
  const t = useT();
  return (
    <View style={styles.card}>
      <View style={styles.text}>
        <Text style={styles.title}>{t.unverified.title}</Text>
        <Text style={styles.description}>
          {receivedAt} · {t.unverified.description}
        </Text>
      </View>
      <Pressable accessibilityRole="button" onPress={onDismiss} hitSlop={12} style={styles.dismiss}>
        <Text style={styles.dismissLabel}>{t.unverified.hide}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.m,
    paddingVertical: spacing.s + 2,
    paddingHorizontal: spacing.m,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: fontSizes.small,
    fontWeight: '600',
    color: colors.textMuted,
  },
  description: {
    fontSize: fontSizes.caption,
    lineHeight: 16,
    color: colors.textSecondary,
  },
  dismiss: {
    paddingTop: 1,
  },
  dismissLabel: {
    fontSize: fontSizes.caption,
    fontWeight: '600',
    color: colors.textSecondary,
  },
});
