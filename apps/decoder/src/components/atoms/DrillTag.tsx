import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSizes, radii, severityColors } from '../../theme/tokens';

type Props = {
  label: string;
  accessibilityLabel: string;
};

export function DrillTag({ label, accessibilityLabel }: Props) {
  return (
    <View style={styles.tag} accessibilityLabel={accessibilityLabel}>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.small,
    backgroundColor: severityColors.warning,
  },
  label: {
    fontSize: fontSizes.caption,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: colors.textInverse,
  },
});
