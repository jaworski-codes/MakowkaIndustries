import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ReceivedState } from '@fala/protocol';
import type { FrameListener } from '../../audio/listen';
import { toMapPoints } from '../../data/points';
import { spacing } from '../../theme/tokens';
import { RegionAlerts } from '../molecules/RegionAlerts';
import { UnverifiedNotice } from '../molecules/UnverifiedNotice';
import { ListenPanel } from '../organisms/ListenPanel';
import { PointsMap } from '../organisms/PointsMap';

type Props = {
  regions: ReceivedState[];
  unverifiedAt: string | null;
  onDismissUnverified: () => void;
  onFrame: FrameListener;
  onOpenSchedule: () => void;
};

export function MapScreen({ regions, unverifiedAt, onDismissUnverified, onFrame, onOpenSchedule }: Props) {
  const points = useMemo(() => regions.flatMap(toMapPoints), [regions]);

  return (
    <PointsMap
      points={points}
      onOpenSchedule={onOpenSchedule}
      overlay={
        <>
          <View style={styles.alerts} pointerEvents="box-none">
            {regions.map((received) => (
              <RegionAlerts key={received.regionKey} received={received} />
            ))}
            {unverifiedAt !== null && <UnverifiedNotice receivedAt={unverifiedAt} onDismiss={onDismissUnverified} />}
          </View>
          <ListenPanel onFrame={onFrame} />
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  alerts: {
    position: 'absolute',
    top: spacing.s,
    left: spacing.s,
    right: spacing.s,
    gap: spacing.s,
  },
});
