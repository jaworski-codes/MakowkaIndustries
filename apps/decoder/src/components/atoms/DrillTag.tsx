import { StyleSheet, Text, View } from 'react-native';
import { useT } from '../../i18n';
import { colors, fontSizes, radii, severityColors } from '../../theme/tokens';

export function DrillTag() {
  const { drill } = useT();
  return (
    <View style={styles.tag} accessibilityLabel={drill.hint}>
      <Text style={styles.label}>{drill.label}</Text>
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
