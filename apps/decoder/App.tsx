import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { toHex } from '@fala/protocol';

export default function App() {
  return (
    <View style={styles.container}>
      <Text>Fala decoder</Text>
      <Text>protocol: {toHex(new Uint8Array([0xfa, 0x1a]))}</Text>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
