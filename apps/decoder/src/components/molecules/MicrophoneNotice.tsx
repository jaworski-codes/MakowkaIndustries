import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSizes, radii, spacing } from '../../theme/tokens';
import { Button } from '../atoms/Button';

type Props = {
  reason: 'denied' | 'error';
  onOpenSettings: () => void;
  onDismiss: () => void;
};

const copy = {
  denied: {
    title: 'Brak dostępu do mikrofonu',
    description:
      'Fala słucha komunikatów przez mikrofon. Włącz go w Ustawieniach: Fala › Mikrofon, a potem wróć i naciśnij Nasłuchuj.',
  },
  error: {
    title: 'Nie udało się włączyć mikrofonu',
    description: 'Mikrofon może być zajęty przez inną aplikację, na przykład rozmowę. Zakończ ją i spróbuj ponownie.',
  },
} as const;

export function MicrophoneNotice({ reason, onOpenSettings, onDismiss }: Props) {
  return (
    <View style={styles.card} accessibilityRole="alert">
      <Text style={styles.title}>{copy[reason].title}</Text>
      <Text style={styles.description}>{copy[reason].description}</Text>
      <View style={styles.actions}>
        {reason === 'denied' ? (
          <>
            <Button label="Otwórz Ustawienia" onPress={onOpenSettings} />
            <Button label="Zamknij" variant="secondary" onPress={onDismiss} />
          </>
        ) : (
          <Button label="Zamknij" variant="secondary" onPress={onDismiss} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.s,
    padding: spacing.l,
    paddingBottom: spacing.xl,
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.card + 6,
    borderTopRightRadius: radii.card + 6,
  },
  title: {
    fontSize: fontSizes.title,
    fontWeight: '600',
    color: colors.text,
  },
  description: {
    fontSize: fontSizes.body,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  actions: {
    marginTop: spacing.s,
    flexDirection: 'row',
    gap: spacing.s,
  },
});
