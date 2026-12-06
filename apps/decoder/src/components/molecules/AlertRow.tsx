import { StyleSheet, Text, View } from 'react-native';
import type { AlertTone } from '../../data/alerts';
import { colors, fontSizes, radii, severityColors, spacing } from '../../theme/tokens';

type Props = {
  text: string;
  topic?: string;
  tone?: AlertTone;
};

const toneColors: Record<AlertTone, string> = {
  danger: severityColors.danger,
  warning: severityColors.warning,
  stayHome: severityColors.stayHome,
  neutral: colors.textSecondary,
};

export function AlertRow({ text, topic, tone = 'neutral' }: Props) {
  return (
    <View style={styles.row} accessible accessibilityLabel={topic ? `${text}, ${topic}` : text}>
      <View style={[styles.bar, { backgroundColor: toneColors[tone] }]} />
      <View style={styles.body}>
        <Text style={styles.text}>{text}</Text>
        {topic && <Text style={styles.topic}>{topic}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.m,
    paddingVertical: spacing.s,
    paddingRight: spacing.m,
    paddingLeft: spacing.s,
    borderRadius: radii.control,
    backgroundColor: colors.surfaceRaised,
  },
  bar: {
    width: 3,
    borderRadius: 2,
  },
  body: {
    flex: 1,
    gap: 2,
  },
  text: {
    fontSize: fontSizes.bodyLarge,
    fontWeight: '600',
    lineHeight: 20,
    color: colors.text,
  },
  topic: {
    fontSize: fontSizes.caption,
    color: colors.textSecondary,
  },
});
