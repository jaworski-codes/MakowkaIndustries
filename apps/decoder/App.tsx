import { StatusBar } from 'expo-status-bar';
import { RootScreen } from './src/components/screens/RootScreen';

export default function App() {
  return (
    <>
      <RootScreen />
      <StatusBar style="light" />
    </>
  );
}
