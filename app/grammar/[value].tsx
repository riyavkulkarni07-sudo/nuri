// app/grammar/[value].tsx
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Image, Pressable, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, font, accentFor } from '../../lib/theme';
import { getAllVideos, getLesson } from '../../lib/data';
import type { LessonContent, Pattern } from '../../lib/types';

/* Grammar detail — shows the lesson's PATTERN CARD for a grammar pattern
   (formula, meaning, example), pulled from the real lesson data, plus the
   videos that use it. Reached from /grammar or Explore's Browse grammar. */

type VideoRow = { id: string; group_id: string; title: string; youtube_video_id: string; grammar_focus: string | null; sentence_count: number | null };

const thumbUrl = (yt: string) => `https://img.youtube.com/vi/${yt}/hqdefault.jpg`;
function parseSeries(title: string): { title: string } {
  const m = title.match(/^\s*\[([^\]]+)\]\s*(.*)$/);
  return m ? { title: m[2] } : { title };
}

function Thumb({ yt, accent }: { yt: string; accent: string }) {
  const [err, setErr] = useState(false);
  return (
    <View style={[styles.thumb, { backgroundColor: accent }]}>
      {!err && <Image source={{ uri: thumbUrl(yt) }} onError={() => setErr(true)} style={StyleSheet.absoluteFill} resizeMode="cover" />}
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <View style={styles.playCircle}><Text style={styles.playGlyph}>▶</Text></View>
      </View>
    </View>
  );
}

export default function GrammarDetail() {
  const { value } = useLocalSearchParams<{ value: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const accent = colors.accent;

  const [ready, setReady] = useState(false);
  const [pattern, setPattern] = useState<Pattern | null>(null);
  const [videos, setVideos] = useState<VideoRow[]>([]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data } = await getAllVideos();
      const all = (data ?? []) as VideoRow[];
      const matches = all.filter(v => v.grammar_focus === value);

      // Pull a representative pattern card from the first matching video's lesson.
      let found: Pattern | null = null;
      for (const v of matches) {
        const { data: ld } = await getLesson(v.id);
        const sentences = ((ld?.content as LessonContent | undefined)?.sentences) ?? [];
        const pats = sentences.flatMap(s => s.patterns ?? []);
        if (pats.length) {
          // prefer a pattern whose text references the grammar label, else first
          found = pats.find(p =>
            [p.formula, p.formula_rom, p.meaning].some(t => (t ?? '').toLowerCase().includes((value ?? '').toLowerCase()))
          ) ?? pats[0];
          break;
        }
      }
      if (!alive) return;
      setPattern(found);
      setVideos(matches);
      setReady(true);
    })();
    return () => { alive = false; };
  }, [value]);

  const openVideo = useCallback(async (videoId: string) => {
    const { data } = await getLesson(videoId);
    const first = (data?.content?.sentences ?? []).find((s: any) => !s.ko.startsWith('<<'));
    if (first) router.push({ pathname: '/lesson/[videoId]/[sentenceId]', params: { videoId, sentenceId: first.id } });
  }, [router]);

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.head, { paddingTop: insets.top + 10 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.back}>
          <Text style={[styles.backGlyph, { color: accent }]}>‹</Text>
        </Pressable>
        <View style={styles.flex1}>
          <Text style={styles.title} numberOfLines={1}>{value}</Text>
          <Text style={styles.sub}>Grammar pattern</Text>
        </View>
      </View>

      {!ready ? (
        <View style={{ flex: 1 }} />
      ) : (
        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          {pattern ? (
            <View style={[styles.pcard, { borderColor: accent }]}>
              <Text style={[styles.pkicker, { color: accent }]}>GRAMMAR PATTERN</Text>
              <Text style={[styles.peyebrow, { color: accent }]}>✨ You'll hear this everywhere</Text>
              <Text style={styles.formula}>{pattern.formula}</Text>
              <Text style={styles.formulaRom}>{pattern.formula_rom}</Text>
              <Text style={styles.pmeaning}>{pattern.meaning}</Text>
              <View style={styles.divider} />
              <Text style={styles.exKo}>{pattern.core_example.ko}</Text>
              <Text style={styles.exRom}>{pattern.core_example.rom}</Text>
              <Text style={[styles.exEn, { color: accent }]}>{pattern.core_example.en}</Text>
              <Text style={styles.exExpl}>{pattern.core_example.explanation}</Text>
            </View>
          ) : (
            <Text style={styles.empty}>No pattern card authored for this one yet.</Text>
          )}

          {videos.length > 0 && (
            <>
              <Text style={styles.kicker}>VIDEOS WITH THIS PATTERN</Text>
              {videos.map((v, i) => {
                const { title } = parseSeries(v.title);
                return (
                  <Pressable key={v.id} onPress={() => openVideo(v.id)} style={[styles.vrow, i > 0 && styles.vrowDivider]}>
                    <Thumb yt={v.youtube_video_id} accent={accentFor(v.group_id).accent} />
                    <View style={styles.flex1}>
                      <Text style={styles.vtitle} numberOfLines={2}>{title}</Text>
                      <Text style={styles.vmeta}>{v.sentence_count ?? '—'} sentences</Text>
                    </View>
                  </Pressable>
                );
              })}
            </>
          )}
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
  center: { alignItems: 'center', justifyContent: 'center' },

  head: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.divider },
  back: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', marginTop: -2 },
  backGlyph: { fontSize: 30, includeFontPadding: false, marginTop: -3 },
  title: { ...fSB, color: colors.text, fontSize: 16 },
  sub: { ...fM, color: colors.text2, fontSize: 12, marginTop: 1 },

  body: { paddingHorizontal: 18, paddingBottom: 28, paddingTop: 6 },
  empty: { ...fM, color: colors.text2, fontSize: 14, textAlign: 'center', marginTop: 30 },

  pcard: { backgroundColor: colors.card, borderWidth: 1, borderRadius: radius.card, padding: 16, marginTop: 12 },
  pkicker: { ...fB, fontSize: 11, letterSpacing: 1.2 },
  peyebrow: { ...fSB, fontSize: 13.5, marginTop: 4 },
  formula: { ...fB, color: colors.text, fontSize: 20, marginTop: 8 },
  formulaRom: { ...fM, color: colors.text2, fontSize: 14, marginTop: 2 },
  pmeaning: { ...fM, color: colors.text, fontSize: 14, marginTop: 6 },
  divider: { height: 1, backgroundColor: colors.divider, marginVertical: 12 },
  exKo: { ...fSB, color: colors.text, fontSize: 16 },
  exRom: { ...fM, color: colors.text2, fontSize: 13, marginTop: 2 },
  exEn: { ...fM, fontSize: 13, marginTop: 3 },
  exExpl: { ...fM, color: colors.text2, fontSize: 13, marginTop: 6, lineHeight: 18 },

  kicker: { ...fB, color: '#E4E4EC', fontSize: 13, letterSpacing: 1.4, marginTop: 24, marginBottom: 12, marginHorizontal: 2 },
  vrow: { flexDirection: 'row', gap: 13, alignItems: 'center', paddingVertical: 11 },
  vrowDivider: { borderTopWidth: 1, borderTopColor: colors.divider },
  thumb: { width: 96, height: 60, borderRadius: radius.md, overflow: 'hidden' },
  playCircle: { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(14,14,16,0.42)', alignItems: 'center', justifyContent: 'center' },
  playGlyph: { color: '#fff', fontSize: 13, marginLeft: 1, includeFontPadding: false },
  vtitle: { ...fSB, color: colors.text, fontSize: 14, lineHeight: 19 },
  vmeta: { ...fM, color: colors.text2, fontSize: 12, marginTop: 3 },
});