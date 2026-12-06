import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ReceivedState } from '@fala/protocol';
import type { HistoryEntry } from '../../hooks/useRegionStates';
import { colors, fontSizes, spacing } from '../../theme/tokens';
import { EmptyState } from '../molecules/EmptyState';
import { HistoryItem } from '../molecules/HistoryItem';
import { RegionAlerts } from '../molecules/RegionAlerts';

type Props = {
  regions: ReceivedState[];
  history: HistoryEntry[];
};

export function MessagesScreen({ regions, history }: Props) {
  if (regions.length === 0 && history.length === 0) {
    return (
      <EmptyState
        title="Komunikaty"
        description="Tu pojawią się polecenia i alerty po odebraniu sygnału. Naciśnij Nasłuchuj na mapie."
      />
    );
  }
  const active = [...regions].sort((a, b) => b.issuedAt - a.issuedAt);
  return (
    <ScrollView contentContainerStyle={styles.list}>
      {active.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.heading}>Aktywne</Text>
          {active.map((received) => (
            <RegionAlerts key={received.regionKey} received={received} />
          ))}
        </View>
      )}
      {history.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.heading}>Zakończone</Text>
          {history.map((entry) => (
            <HistoryItem key={entry.id} entry={entry} />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.l,
    padding: spacing.m,
  },
  section: {
    gap: spacing.s,
  },
  heading: {
    fontSize: fontSizes.caption,
    fontWeight: '600',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: colors.textSecondary,
  },
});
