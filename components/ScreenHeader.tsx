// components/ScreenHeader.tsx
// In-body header that matches the mockup (back chevron + title + subtitle) and
// pads for the status bar using the real safe-area inset — so the title never
// rides up under the clock the way the native header does under edge-to-edge.

import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font } from '../lib/theme';

type Props = { title: string; subtitle?: string; accent?: string };

export default function ScreenHeader({ title, subtitle, accent }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.wrap, { paddingTop: insets.top + 8 }]}>
      <Pressable onPress={() => router.back()} hitSlop={12} style={styles.back}>
        <Text style={[styles.chevron, accent ? { color: accent } : null]}>‹</Text>
      </Pressable>
      <View style={styles.flex}>
        <Text style={styles.title} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 12,
    backgroundColor: colors.bg,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  back: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  chevron: { color: colors.text, fontSize: 30, lineHeight: 30, marginTop: -3 },
  title: { color: colors.text, fontFamily: font.family.semibold, fontSize: 16 },
  subtitle: { color: colors.text2, fontFamily: font.family.regular, fontSize: 12, marginTop: 1 },
});