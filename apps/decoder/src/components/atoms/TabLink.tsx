import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSizes, radii } from '../../theme/tokens';

type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
  unread?: boolean;
  count?: number;
  accessibilityLabel?: string;
};

export function TabLink({ label, selected, onPress, unread = false, count = 0, accessibilityLabel }: Props) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={[styles.tab, selected && styles.tabSelected]}
    >
      <View style={styles.content}>
        <Text style={[styles.label, selected && styles.labelSelected, unread && styles.labelUnread]}>{label}</Text>
        {count > 0 && (
          <View style={[styles.count, unread && styles.countUnread]}>
            <Text style={[styles.countText, unread && styles.countTextUnread]}>{count}</Text>
          </View>
        )}
        {unread && count === 0 && <View style={styles.dot} />}
      </View>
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
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  label: {
    fontSize: fontSizes.bodyLarge,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  labelSelected: {
    color: colors.text,
  },
  labelUnread: {
    color: colors.focus,
  },
  count: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: radii.control,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  countUnread: {
    backgroundColor: colors.focus,
  },
  countText: {
    fontSize: fontSizes.caption,
    fontWeight: '700',
    color: colors.textMuted,
  },
  countTextUnread: {
    color: colors.textInverse,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.focus,
  },
});
