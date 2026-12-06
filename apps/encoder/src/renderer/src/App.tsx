import { useState } from 'react';
import { ConsoleProvider } from './state/ConsoleState';
import { BroadcastProvider } from './state/BroadcastState';
import { AppHeader, type Section } from './components/organisms/AppHeader';
import { PointsScreen } from './components/screens/PointsScreen';
import { MessagesScreen } from './components/screens/MessagesScreen';
import { ScreenBoundary } from './components/templates/ScreenBoundary';

export function App() {
  const [section, setSection] = useState<Section>('messages');

  return (
    <ConsoleProvider>
      <BroadcastProvider>
        <div className="app">
          <AppHeader section={section} onSection={setSection} />
          <ScreenBoundary key={section}>
            {section === 'points' && <PointsScreen />}
            {section === 'messages' && <MessagesScreen />}
            {section === 'history' && <main className="console" />}
          </ScreenBoundary>
        </div>
      </BroadcastProvider>
    </ConsoleProvider>
  );
}
