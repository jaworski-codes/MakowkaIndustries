import { useState } from 'react';
import { useLanguage } from '../../i18n';
import { useRegionStates } from '../../hooks/useRegionStates';
import { formatTime } from '../../utils/time';
import { AppHeader } from '../molecules/AppHeader';
import { TabBar } from '../molecules/TabBar';
import { ScreenLayout } from '../templates/ScreenLayout';
import { HistoryScreen } from './HistoryScreen';
import { MapScreen } from './MapScreen';
import { MessagesScreen } from './MessagesScreen';

type Tab = 'map' | 'messages' | 'history';

const tabValues: Tab[] = ['map', 'messages', 'history'];

export function RootScreen() {
  const [tab, setTab] = useState<Tab>('map');
  const { language, setLanguage, t } = useLanguage();
  const tabs = tabValues.map((value) => ({ value, label: t.tabs[value] }));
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
        />
      )}
      {tab === 'messages' && <MessagesScreen regions={regions} />}
      {tab === 'history' && <HistoryScreen history={history} />}
    </ScreenLayout>
  );
}
