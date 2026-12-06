import Svg, { Path } from 'react-native-svg';
import { View } from 'react-native';

type Props = {
  degrees: number;
  size?: number;
  color: string;
};

export function DirectionArrow({ degrees, size = 22, color }: Props) {
  return (
    <View style={{ width: size, height: size, transform: [{ rotate: `${degrees}deg` }] }}>
      <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Path d="M12 2 L20 21 L12 16.5 L4 21 Z" fill={color} />
      </Svg>
    </View>
  );
}
