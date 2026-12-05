import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing } from '../../theme/tokens';

type Props = {
  header: ReactNode;
  tabs: ReactNode;
  children: ReactNode;
};

export function ScreenLayout({ header, tabs, children }: Props) {
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      {header}
      <View style={styles.tabs}>{tabs}</View>
      <View style={styles.content}>{children}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  tabs: {
    paddingHorizontal: spacing.l,
  },
  content: {
    flex: 1,
  },
});
