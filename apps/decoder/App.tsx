import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { toHex } from '@fala/protocol';

export default function App() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Fala</Text>
      <Text style={styles.subtitle}>Dekoder komunikatów</Text>
      <Text style={styles.meta}>protocol {toHex(new Uint8Array([0xfa, 0x1a]))}</Text>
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
  title: {
    fontSize: 40,
    fontWeight: '700',
  },
  subtitle: {
    marginTop: 8,
    fontSize: 17,
    color: '#444',
  },
  meta: {
    position: 'absolute',
    bottom: 48,
    fontSize: 12,
    color: '#999',
  },
});
