import { StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme/colors';

/** Separador de manuscrito: ——— ✦ ———, en oro. */
export function Ornament({ width = 220 }: { width?: number }) {
  return (
    <View style={[styles.row, { width }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.line} />
      <Text style={styles.gem}>✦</Text>
      <View style={styles.line} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'center' },
  line: { flex: 1, height: 1, backgroundColor: colors.goldDim },
  gem: { color: colors.gold, fontSize: 14 },
});
