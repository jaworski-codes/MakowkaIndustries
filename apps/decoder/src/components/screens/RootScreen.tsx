import { useEffect, useState } from 'react';
import { type Language, strings } from '../../data/strings';
import { LanguageProvider } from '../../hooks/useLanguage';
import { useRegionStates } from '../../hooks/useRegionStates';
import { formatTime } from '../../utils/time';
import { AppHeader } from '../molecules/AppHeader';
import { TabBar } from '../molecules/TabBar';
import { ScreenLayout } from '../templates/ScreenLayout';
import { HistoryScreen } from './HistoryScreen';
import { MapScreen } from './MapScreen';
import { MessagesScreen } from './MessagesScreen';

type Tab = 'map' | 'messages' | 'history';

export function RootScreen() {
  const [tab, setTab] = useState<Tab>('map');
  const [language, setLanguage] = useState<Language>('pl');
  const { regions, history, receivedAt, unverifiedAt, dismissUnverified, onFrame } = useRegionStates();
  const t = strings[language];
  // Sorted: the reducer moves every received region to the end, so array order changes on a re-sign.
  const alertsKey = [...regions]
    .sort((a, b) => (a.regionKey < b.regionKey ? -1 : a.regionKey > b.regionKey ? 1 : 0))
    .map((region) => `${region.regionKey}:${region.state.alerts.join(',')}`)
    .join('|');
  const [alertsChangedAt, setAlertsChangedAt] = useState<number | null>(null);
  const [seenAlertsKey, setSeenAlertsKey] = useState(alertsKey);
  const unread = alertsKey !== seenAlertsKey && regions.length > 0;
  const activeCount = regions.reduce((sum, region) => sum + region.state.alerts.length, 0);

  useEffect(() => {
    if (tab === 'messages' || regions.length === 0) setSeenAlertsKey(alertsKey);
  }, [tab, alertsKey, regions.length]);

  useEffect(() => {
    if (regions.length > 0) setAlertsChangedAt(Date.now());
  }, [alertsKey]);

  const tabs = (['map', 'messages', 'history'] as const).map((value) => {
    const label = t.tabs[value];
    if (value !== 'messages') return { value, label };
    const a11y = [label, unread && t.tabUnreadA11y, activeCount > 0 && t.tabActiveA11y(activeCount)];
    return {
      value,
      label,
      unread,
      count: activeCount,
      accessibilityLabel: a11y.filter(Boolean).join(', '),
    };
  });

  return (
    <LanguageProvider value={language}>
      <ScreenLayout
        header={
          <AppHeader
            receivedAt={receivedAt === null ? null : formatTime(receivedAt)}
            language={language}
            onLanguageChange={setLanguage}
          />
        }
        tabs={<TabBar tabs={tabs} value={tab} onChange={setTab} />}
      >
        {tab === 'map' && (
          <MapScreen
            regions={regions}
            alertsChangedAt={alertsChangedAt}
            unverifiedAt={unverifiedAt === null ? null : formatTime(unverifiedAt)}
            onDismissUnverified={dismissUnverified}
            onFrame={onFrame}
          />
        )}
        {tab === 'messages' && <MessagesScreen regions={regions} />}
        {tab === 'history' && <HistoryScreen history={history} />}
      </ScreenLayout>
    </LanguageProvider>
  );
}
