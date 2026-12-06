import { StyleSheet, View } from 'react-native';

type Props = {
  level: number;
  color: string;
};

const barWeights = [0.45, 0.75, 1, 0.75, 0.45];
const maxHeight = 18;
const minHeight = 3;

export function LevelMeter({ level, color }: Props) {
  return (
    <View style={styles.meter} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {barWeights.map((weight, index) => (
        <View
          key={index}
          style={[
            styles.bar,
            { backgroundColor: color, height: minHeight + (maxHeight - minHeight) * level * weight },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  meter: {
    width: 22,
    height: maxHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bar: {
    width: 3,
    borderRadius: 1.5,
  },
});
