import { StyleSheet, View } from 'react-native';
import { Language, useT } from '../../i18n';
import { colors, radii } from '../../theme/tokens';
import { SegmentButton } from '../atoms/SegmentButton';

const languages: { value: Language; label: string; name: string }[] = [
  { value: 'pl', label: 'PL', name: 'Polski' },
  { value: 'uk', label: 'UA', name: 'Українська' },
  { value: 'en', label: 'EN', name: 'English' },
];

type Props = {
  value: Language;
  onChange: (language: Language) => void;
};

export function LanguageSwitch({ value, onChange }: Props) {
  const t = useT();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t.header.languageSwitch} style={styles.group}>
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
