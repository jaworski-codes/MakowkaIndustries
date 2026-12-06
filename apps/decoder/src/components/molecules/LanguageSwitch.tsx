import { StyleSheet, View } from 'react-native';
import { colors, radii } from '../../theme/tokens';
import type { Language } from '../../data/strings';
import { SegmentButton } from '../atoms/SegmentButton';

const languages: { value: Language; label: string; name: string }[] = [
  { value: 'pl', label: 'PL', name: 'Polski' },
  { value: 'uk', label: 'UA', name: 'Українська' },
  { value: 'en', label: 'EN', name: 'English' },
];

type Props = {
  value: Language;
  onChange: (language: Language) => void;
  accessibilityLabel: string;
};

export function LanguageSwitch({ value, onChange, accessibilityLabel }: Props) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={styles.group}>
      {languages.map((language) => (
        <SegmentButton
          key={language.value}
          label={language.label}
          accessibilityLabel={language.name}
          selected={language.value === value}
          onPress={() => onChange(language.value)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    flexDirection: 'row',
    gap: 2,
    padding: 3,
    backgroundColor: colors.surface,
    borderRadius: radii.card,
  },
});
