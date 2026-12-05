import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSizes, spacing } from '../../theme/tokens';

type Props = {
  title: string;
  description: string;
};

export function EmptyState({ title, description }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s,
    padding: spacing.xl,
  },
  title: {
    fontSize: fontSizes.title,
    fontWeight: '600',
    color: colors.text,
  },
  description: {
    fontSize: fontSizes.small,
    lineHeight: 18,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
