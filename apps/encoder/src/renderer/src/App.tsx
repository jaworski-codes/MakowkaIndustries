import { useState } from 'react';
import { ConsoleProvider } from './state/ConsoleState';
import { AppHeader, type Section } from './components/organisms/AppHeader';
import { MessagesScreen } from './components/screens/MessagesScreen';
import { ScreenBoundary } from './components/templates/ScreenBoundary';

export function App() {
  const [section, setSection] = useState<Section>('messages');

  return (
    <ConsoleProvider>
      <div className="app">
        <AppHeader section={section} onSection={setSection} />
        <ScreenBoundary key={section}>
          {section === 'messages' ? <MessagesScreen /> : <main className="console" />}
        </ScreenBoundary>
      </div>
    </ConsoleProvider>
  );
}
