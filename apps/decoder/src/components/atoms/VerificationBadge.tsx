import { StyleSheet, Text, View } from 'react-native';
import { useT } from '../../i18n';
import { colors, fontSizes, radii, severityColors } from '../../theme/tokens';

export function VerificationBadge() {
  const { verified } = useT();
  return (
    <View style={styles.badge} accessibilityLabel={verified.hint}>
      <Text style={styles.label}>{verified.label}</Text>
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
