import { StyleSheet, View } from 'react-native';
import { colors } from '../../theme/tokens';
import { TabLink } from '../atoms/TabLink';

type Props<T extends string> = {
  tabs: { value: T; label: string; unread?: boolean; count?: number; accessibilityLabel?: string }[];
  value: T;
  onChange: (tab: T) => void;
};

export function TabBar<T extends string>({ tabs, value, onChange }: Props<T>) {
  return (
    <View accessibilityRole="tablist" style={styles.bar}>
      {tabs.map((tab) => (
        <TabLink
          key={tab.value}
          label={tab.label}
          selected={tab.value === value}
          unread={tab.unread}
          count={tab.count}
          accessibilityLabel={tab.accessibilityLabel}
          onPress={() => onChange(tab.value)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    gap: 22,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
});
