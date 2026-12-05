import { StyleSheet, View } from 'react-native';
import { colors } from '../../theme/tokens';

type Props = {
  color: string;
  selected?: boolean;
};

export function PointPin({ color, selected = false }: Props) {
  return (
    <View style={styles.pin}>
      <View style={[styles.head, selected && styles.headSelected, { backgroundColor: color }]}>
        <View style={[styles.core, selected && styles.coreSelected]} />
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
  core: {
    width: 10,
    height: 10,
    borderRadius: 3,
    backgroundColor: colors.background,
  },
  coreSelected: {
    width: 14,
    height: 14,
    borderRadius: 4,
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
