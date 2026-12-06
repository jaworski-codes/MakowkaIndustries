import { ScrollView, StyleSheet, Text } from 'react-native';
import type { ReceivedState } from '@fala/protocol';
import { useLanguage } from '../../hooks/useLanguage';
import { colors, fontSizes, spacing } from '../../theme/tokens';
import { EmptyState } from '../molecules/EmptyState';
import { RegionAlerts } from '../molecules/RegionAlerts';

type Props = {
  regions: ReceivedState[];
};

export function MessagesScreen({ regions }: Props) {
  const { t } = useLanguage();
  if (regions.length === 0) {
    return (
      <EmptyState
        title={t.messagesTitle}
        description={t.messagesEmpty}
      />
    );
  }
  const active = [...regions].sort((a, b) => b.issuedAt - a.issuedAt);
  return (
    <ScrollView contentContainerStyle={styles.list}>
      <Text style={styles.heading}>{t.activeHeading}</Text>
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
