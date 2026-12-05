import { StyleSheet, View } from 'react-native';
import { colors } from '../../theme/tokens';

type Props = {
  color: string;
};

export function PointPin({ color }: Props) {
  return (
    <View style={styles.pin} pointerEvents="none">
      <View style={[styles.head, { backgroundColor: color }]}>
        <View style={styles.core} />
      </View>
      <View style={[styles.stalk, { backgroundColor: color }]} />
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
  core: {
    width: 10,
    height: 10,
    borderRadius: 3,
    backgroundColor: colors.background,
  },
  stalk: {
    width: 2,
    height: 10,
  },
  ground: {
    width: 6,
    height: 6,
    borderRadius: 3,
    borderWidth: 1.5,
    borderColor: colors.background,
  },
});
