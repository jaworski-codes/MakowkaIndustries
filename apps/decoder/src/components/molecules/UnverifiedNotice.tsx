import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSizes, radii, spacing } from '../../theme/tokens';
import { Button } from '../atoms/Button';

type Props = {
  receivedAt: string;
  onDismiss: () => void;
};

export function UnverifiedNotice({ receivedAt, onDismiss }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.text}>
        <Text style={styles.title}>
          Odebrano niezweryfikowany komunikat <Text style={styles.time}>· {receivedAt}</Text>
        </Text>
        <Text style={styles.description}>Nie udało się potwierdzić nadawcy. Treść nie jest pokazywana.</Text>
      </View>
      <Button label="Ukryj" variant="secondary" onPress={onDismiss} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    padding: spacing.m,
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
  time: {
    fontWeight: '400',
    color: colors.textSecondary,
  },
  description: {
    fontSize: fontSizes.caption,
    lineHeight: 16,
    color: colors.textSecondary,
  },
});
