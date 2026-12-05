import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, fontSizes } from '../../theme/tokens';

type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
};

export function TabLink({ label, selected, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.tab, selected && styles.tabSelected]}
    >
      <Text style={[styles.label, selected && styles.labelSelected]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tab: {
    height: 44,
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabSelected: {
    borderBottomColor: colors.text,
  },
  label: {
    fontSize: fontSizes.bodyLarge,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  labelSelected: {
    color: colors.text,
  },
});
