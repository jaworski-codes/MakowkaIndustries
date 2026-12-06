import { ScrollView, StyleSheet, Text } from 'react-native';
import type { HistoryEntry } from '../../hooks/useRegionStates';
import { colors, fontSizes, spacing } from '../../theme/tokens';
import { EmptyState } from '../molecules/EmptyState';
import { HistoryItem } from '../molecules/HistoryItem';

type Props = {
  history: HistoryEntry[];
};

export function HistoryScreen({ history }: Props) {
  if (history.length === 0) {
    return <EmptyState title="Historia" description="Tu pojawią się zakończone alerty i wygasłe stany rejonów." />;
  }
  return (
    <ScrollView contentContainerStyle={styles.list}>
      <Text style={styles.heading}>Zakończone</Text>
      {history.map((entry) => (
        <HistoryItem key={entry.id} entry={entry} />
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
