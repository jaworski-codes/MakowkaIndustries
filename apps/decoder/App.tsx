import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RootScreen } from './src/components/screens/RootScreen';
import { LanguageProvider } from './src/i18n';

export default function App() {
  return (
    <SafeAreaProvider>
      <LanguageProvider>
        <RootScreen />
      </LanguageProvider>
      <StatusBar style="light" />
    </SafeAreaProvider>
  );
}
