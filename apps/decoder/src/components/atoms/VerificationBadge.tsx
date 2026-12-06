import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSizes, radii, severityColors } from '../../theme/tokens';

type Props = {
  label: string;
  accessibilityLabel: string;
};

export function VerificationBadge({ label, accessibilityLabel }: Props) {
  return (
    <View style={styles.badge} accessibilityLabel={accessibilityLabel}>
      <Text style={styles.label}>{label}</Text>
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
