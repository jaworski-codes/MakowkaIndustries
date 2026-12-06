import { Pressable, StyleSheet, Text } from 'react-native';
import { useT } from '../../i18n';
import { colors, fontSizes, radii } from '../../theme/tokens';
import { LevelMeter } from '../atoms/LevelMeter';
import { MicIcon } from '../atoms/MicIcon';

type Props = {
  listening: boolean;
  busy: boolean;
  level: number;
  onPress: () => void;
};

export function ListenButton({ listening, busy, level, onPress }: Props) {
  const t = useT();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={listening ? t.listen.stopHint : t.listen.startHint}
      accessibilityState={{ selected: listening, busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        listening ? styles.listening : styles.idle,
        (pressed || busy) && styles.pressed,
      ]}
    >
      {listening ? <LevelMeter level={level} color={colors.text} /> : <MicIcon color={colors.textInverse} />}
      <Text style={[styles.label, { color: listening ? colors.text : colors.textInverse }]}>
        {listening ? t.listen.listening : t.listen.idle}
      </Text>
      {listening && <Text style={styles.hint}>{t.listen.stop}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 46,
    paddingLeft: 13,
    paddingRight: 16,
    borderRadius: radii.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  idle: {
    backgroundColor: colors.text,
  },
  listening: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: {
    opacity: 0.8,
  },
  label: {
    fontSize: fontSizes.bodyLarge,
    fontWeight: '600',
  },
  hint: {
    marginLeft: 4,
    paddingLeft: 10,
    borderLeftWidth: 1,
    borderLeftColor: colors.border,
    fontSize: fontSizes.small,
    fontWeight: '600',
    color: colors.textSecondary,
  },
});
