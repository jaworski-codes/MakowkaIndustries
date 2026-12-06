import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSizes, radii, severityColors } from '../../theme/tokens';

export function VerificationBadge() {
  return (
    <View style={styles.badge} accessibilityLabel="Podpis nadawcy zweryfikowany">
      <Text style={styles.label}>✓ Zweryfikowano</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.small,
    backgroundColor: severityColors.safe,
  },
  label: {
    fontSize: fontSizes.caption,
    fontWeight: '600',
    color: colors.textInverse,
  },
});
