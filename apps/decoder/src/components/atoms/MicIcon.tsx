import { StyleSheet, View } from 'react-native';

type Props = {
  color: string;
};

export function MicIcon({ color }: Props) {
  return (
    <View style={styles.icon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.capsule, { borderColor: color }]} />
      <View style={[styles.holder, { borderColor: color }]} />
      <View style={[styles.stem, { backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  icon: {
    width: 20,
    height: 20,
    alignItems: 'center',
  },
  capsule: {
    marginTop: 1,
    width: 8,
    height: 12,
    borderRadius: 4,
    borderWidth: 2,
  },
  holder: {
    position: 'absolute',
    top: 6,
    width: 14,
    height: 9,
    borderBottomLeftRadius: 7,
    borderBottomRightRadius: 7,
    borderWidth: 2,
    borderTopWidth: 0,
  },
  stem: {
    position: 'absolute',
    top: 15,
    width: 2,
    height: 4,
  },
});
