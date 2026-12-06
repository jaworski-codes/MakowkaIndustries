import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSizes } from '../../theme/tokens';
import type { Language } from '../../data/strings';
import { useLanguage } from '../../hooks/useLanguage';
import { LanguageSwitch } from './LanguageSwitch';

type Props = {
  receivedAt: string | null;
  language: Language;
  onLanguageChange: (language: Language) => void;
};

export function AppHeader({ receivedAt, language, onLanguageChange }: Props) {
  const { t } = useLanguage();
  return (
    <View style={styles.header}>
      <Text style={styles.logo}>Fala</Text>
      <View style={styles.status}>
        <Text style={styles.statusText}>{t.offline}</Text>
        <Text style={styles.statusText}>
          {t.received} <Text style={styles.statusValue}>{receivedAt ?? '—'}</Text>
        </Text>
      </View>
      <View style={styles.language}>
        <LanguageSwitch value={language} onChange={onLanguageChange} accessibilityLabel={t.languageSwitch} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    height: 64,
    paddingLeft: 16,
    paddingRight: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logo: {
    fontSize: fontSizes.logo,
    fontWeight: '600',
    letterSpacing: -0.4,
    color: colors.text,
  },
  status: {
    paddingLeft: 10,
    borderLeftWidth: 1,
    borderLeftColor: colors.border,
    gap: 1,
  },
  statusText: {
    fontSize: fontSizes.caption,
    lineHeight: 15,
    color: colors.textSecondary,
  },
  statusValue: {
    color: colors.text,
    fontWeight: '600',
  },
  language: {
    marginLeft: 'auto',
  },
});
