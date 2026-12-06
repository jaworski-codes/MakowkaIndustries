import { useState } from 'react';
import { AppHeader, type Section } from './components/organisms/AppHeader';
import { ScreenBoundary } from './components/templates/ScreenBoundary';

export function App() {
  const [section, setSection] = useState<Section>('points');

  return (
    <div className="app">
      <AppHeader section={section} onSection={setSection} />
      <ScreenBoundary key={section}>
        <main className="console" />
      </ScreenBoundary>
    </div>
  );
}
