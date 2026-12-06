import { ScrollView, StyleSheet, Text } from 'react-native';
import type { ReceivedState } from '@fala/protocol';
import { colors, fontSizes, spacing } from '../../theme/tokens';
import { EmptyState } from '../molecules/EmptyState';
import { RegionAlerts } from '../molecules/RegionAlerts';

type Props = {
  regions: ReceivedState[];
};

export function MessagesScreen({ regions }: Props) {
  if (regions.length === 0) {
    return (
      <EmptyState
        title="Komunikaty"
        description="Tu pojawią się aktywne polecenia i alerty po odebraniu sygnału. Naciśnij Nasłuchuj na mapie."
      />
    );
  }
  const active = [...regions].sort((a, b) => b.issuedAt - a.issuedAt);
  return (
    <ScrollView contentContainerStyle={styles.list}>
      <Text style={styles.heading}>Aktywne</Text>
      {active.map((received) => (
        <RegionAlerts key={received.regionKey} received={received} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.s,
    padding: spacing.m,
  },
  heading: {
    fontSize: fontSizes.caption,
    fontWeight: '600',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: colors.textSecondary,
  },
});
