import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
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
  alertsChangedAt: number | null;
  unverifiedAt: string | null;
  onDismissUnverified: () => void;
  onFrame: FrameListener;
};

const alertsVisibleMs = 6_000;
const fadeMs = 300;

export function MapScreen({ regions, alertsChangedAt, unverifiedAt, onDismissUnverified, onFrame }: Props) {
  const points = useMemo(() => regions.flatMap(toMapPoints), [regions]);
  const alertsShown = useAlertsShown(alertsChangedAt);

  return (
    <PointsMap
      points={points}
      overlay={
        <>
          <View style={styles.alerts} pointerEvents="box-none">
            {alertsShown.visible && (
              <Animated.View style={[styles.alertList, { opacity: alertsShown.opacity }]} pointerEvents="none">
                {regions.map((received) => (
                  <RegionAlerts key={received.regionKey} received={received} />
                ))}
              </Animated.View>
            )}
            {unverifiedAt !== null && <UnverifiedNotice receivedAt={unverifiedAt} onDismiss={onDismissUnverified} />}
          </View>
          <ListenPanel onFrame={onFrame} />
        </>
      }
    />
  );
}

function useAlertsShown(changedAt: number | null) {
  const remainingMs = () => (changedAt === null ? 0 : changedAt + alertsVisibleMs - Date.now());
  const opacity = useRef(new Animated.Value(remainingMs() > 0 ? 1 : 0)).current;
  const [visible, setVisible] = useState(remainingMs() > 0);

  useEffect(() => {
    const remaining = remainingMs();
    if (remaining <= 0) return;
    opacity.setValue(1);
    setVisible(true);
    const timer = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: fadeMs, useNativeDriver: true }).start(({ finished }) => {
        if (finished) setVisible(false);
      });
    }, remaining);
    return () => {
      clearTimeout(timer);
      opacity.stopAnimation();
    };
  }, [changedAt]);

  return { visible, opacity };
}

const styles = StyleSheet.create({
  alerts: {
    position: 'absolute',
    top: spacing.s,
    left: spacing.s,
    right: spacing.s,
    gap: spacing.s,
  },
  alertList: {
    gap: spacing.s,
  },
});
