import { StyleSheet, View } from 'react-native';
import { colors, type IconName } from '../../theme/tokens';
import { Icon } from './Icon';

type Props = {
  color: string;
  icon: IconName;
  selected?: boolean;
};

export function PointPin({ color, icon, selected = false }: Props) {
  return (
    <View style={styles.pin}>
      <View style={[styles.head, selected && styles.headSelected, { backgroundColor: color }]}>
        <Icon name={icon} size={selected ? 22 : 17} color={colors.background} />
      </View>
      <View style={[styles.stalk, selected && styles.stalkSelected, { backgroundColor: color }]} />
      <View style={[styles.ground, { backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  pin: {
    alignItems: 'center',
  },
  head: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headSelected: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: colors.text,
  },
  stalk: {
    width: 2,
    height: 10,
  },
  stalkSelected: {
    width: 3,
    height: 14,
  },
  ground: {
    width: 6,
    height: 6,
    borderRadius: 3,
    borderWidth: 1.5,
    borderColor: colors.background,
  },
});
