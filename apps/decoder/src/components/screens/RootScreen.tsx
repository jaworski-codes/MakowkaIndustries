import { useState } from 'react';
import { useRegionStates } from '../../hooks/useRegionStates';
import { formatTime } from '../../utils/time';
import { AppHeader } from '../molecules/AppHeader';
import { Language } from '../molecules/LanguageSwitch';
import { TabBar } from '../molecules/TabBar';
import { ScreenLayout } from '../templates/ScreenLayout';
import { HistoryScreen } from './HistoryScreen';
import { MapScreen } from './MapScreen';
import { ScheduleScreen } from './ScheduleScreen';

type Tab = 'map' | 'schedule' | 'history';

const tabs: { value: Tab; label: string }[] = [
  { value: 'map', label: 'Mapa' },
  { value: 'schedule', label: 'Harmonogram' },
  { value: 'history', label: 'Historia' },
];

export function RootScreen() {
  const [tab, setTab] = useState<Tab>('map');
  const [language, setLanguage] = useState<Language>('pl');
  const { regions, history, receivedAt, unverifiedAt, dismissUnverified, onFrame } = useRegionStates();

  return (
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
          unverifiedAt={unverifiedAt === null ? null : formatTime(unverifiedAt)}
          onDismissUnverified={dismissUnverified}
          onFrame={onFrame}
          onOpenSchedule={() => setTab('schedule')}
        />
      )}
      {tab === 'schedule' && <ScheduleScreen />}
      {tab === 'history' && <HistoryScreen history={history} />}
    </ScreenLayout>
  );
}
