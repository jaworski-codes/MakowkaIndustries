import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSizes, radii, severityColors } from '../../theme/tokens';

export function DrillTag() {
  return (
    <View style={styles.tag} accessibilityLabel="Ćwiczenia, to nie jest prawdziwy komunikat">
      <Text style={styles.label}>ĆWICZENIA</Text>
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
