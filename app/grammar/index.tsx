// app/grammar/index.tsx
import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, font } from '../../lib/theme';
import { getAllVideos } from '../../lib/data';

// All grammar patterns as a plain text reference — no thumbnails, no navigation
// into videos (per design note). Each row is just the pattern + a video count.
type VideoRow = { grammar_focus: string | null };

export default function GrammarIndex() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const accent = colors.accent;

  const [ready, setReady] = useState(false);
  const [grammars, setGrammars] = useState<[string, number][]>([]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data } = await getAllVideos();
      if (!alive) return;
      const map: Record<string, number> = {};
      for (const v of ((data ?? []) as VideoRow[])) {
        if (v.grammar_focus) map[v.grammar_focus] = (map[v.grammar_focus] ?? 0) + 1;
      }
      setGrammars(Object.entries(map).sort((a, b) => b[1] - a[1]));
      setReady(true);
    })();
    return () => { alive = false; };
  }, []);

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={[styles.head, { paddingTop: insets.top + 10 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.back}>
          <Text style={[styles.backGlyph, { color: accent }]}>‹</Text>
        </Pressable>
        <View style={styles.flex1}>
          <Text style={styles.title}>Grammar patterns</Text>
          {ready && <Text style={styles.sub}>{grammars.length} {grammars.length === 1 ? 'pattern' : 'patterns'}</Text>}
        </View>
      </View>

      {!ready ? (
        <View style={{ flex: 1 }} />
      ) : (
        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          {grammars.length === 0 ? (
            <Text style={styles.empty}>No grammar patterns tagged yet.</Text>
          ) : grammars.map(([g, n], i) => (
            <Pressable
              key={g}
              onPress={() => router.push({ pathname: '/grammar/[value]', params: { value: g } })}
              style={[styles.row, i > 0 && styles.rowDivider]}
            >
              <Text style={styles.ko}>{g}</Text>
              <View style={styles.rowRight}>
                <Text style={styles.n}>{n} {n === 1 ? 'video' : 'videos'}</Text>
                <Text style={[styles.chev, { color: accent }]}>›</Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const fB = { fontFamily: font.family.bold, fontWeight: font.weight.bold } as const;
const fSB = { fontFamily: font.family.semibold, fontWeight: font.weight.semibold } as const;
const fM = { fontFamily: font.family.medium, fontWeight: font.weight.medium } as const;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex1: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.divider },
  back: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', marginTop: -2 },
  backGlyph: { fontSize: 30, includeFontPadding: false, marginTop: -3 },
  title: { ...fSB, color: colors.text, fontSize: 16 },
  sub: { ...fM, color: colors.text2, fontSize: 12, marginTop: 1 },

  body: { paddingHorizontal: 18, paddingBottom: 28 },
  empty: { ...fM, color: colors.text2, fontSize: 14, textAlign: 'center', marginTop: 40 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16 },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.divider },
  ko: { ...fSB, color: colors.text, fontSize: 16 },
  n: { ...fM, color: colors.attribution, fontSize: 12.5 },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chev: { fontSize: 20, includeFontPadding: false },
});