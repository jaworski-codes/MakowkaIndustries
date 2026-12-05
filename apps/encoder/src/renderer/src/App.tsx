import { useCallback, useState } from 'react';
import { ConsoleProvider } from './state/ConsoleState';
import { AppHeader, type Section } from './components/organisms/AppHeader';
import { PointsScreen, type PointIntent } from './components/screens/PointsScreen';
import { MessagesScreen } from './components/screens/MessagesScreen';
import { HistoryScreen } from './components/screens/HistoryScreen';
import { ScreenBoundary } from './components/templates/ScreenBoundary';

export function App() {
  const [section, setSection] = useState<Section>('points');
  const [intent, setIntent] = useState<PointIntent>(null);
  const clearIntent = useCallback(() => setIntent(null), []);

  return (
    <ConsoleProvider>
      <div className="app">
        <AppHeader section={section} onSection={setSection} />
        <ScreenBoundary key={section}>
          {section === 'points' && <PointsScreen intent={intent} onIntentHandled={clearIntent} />}
          {section === 'messages' && (
            <MessagesScreen
              onPointIntent={(kind, position) => {
                setIntent({ kind, position });
                setSection('points');
              }}
            />
          )}
          {section === 'history' && <HistoryScreen />}
        </ScreenBoundary>
      </div>
    </ConsoleProvider>
  );
}
