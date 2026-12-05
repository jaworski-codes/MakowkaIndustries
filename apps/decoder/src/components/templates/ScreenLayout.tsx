import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Constants from 'expo-constants';
import { colors, spacing } from '../../theme/tokens';

type Props = {
  header: ReactNode;
  tabs: ReactNode;
  children: ReactNode;
};

export function ScreenLayout({ header, tabs, children }: Props) {
  return (
    <View style={styles.screen}>
      {header}
      <View style={styles.tabs}>{tabs}</View>
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingTop: Constants.statusBarHeight,
    backgroundColor: colors.background,
  },
  tabs: {
    paddingHorizontal: spacing.l,
  },
  content: {
    flex: 1,
  },
});
