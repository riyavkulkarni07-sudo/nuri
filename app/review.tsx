// app/review.tsx
// Daily Review (build_spec_v5_delta D3f) — a short MIXED quiz built from the
// quiz items of sentences the user has already COMPLETED, across all videos.
// Reuses the exact per-sentence Quiz UI. Read-only: it doesn't touch progress
// or the streak (it's practice, not new learning).

import { useEffect, useState } from 'react';
import { Text, View, Pressable, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { getLesson } from '../lib/data';
import { getWatchedMap, getProgress } from '../lib/storage';
import { colors, font, radius, FALLBACK_ACCENT, onAccent } from '../lib/theme';
import type { QuizItem, LessonContent } from '../lib/types';
import ScreenHeader from '../components/ScreenHeader';

const MAX_ITEMS = 6;
const accent = FALLBACK_ACCENT.accent; // review spans artists → app default accent

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function DailyReview() {
  const router = useRouter();

  const [ready, setReady] = useState(false);
  const [items, setItems] = useState<QuizItem[]>([]);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const watched = await getWatchedMap();
      const pool: QuizItem[] = [];
      await Promise.all(Object.keys(watched).map(async (vid) => {
        const done = await getProgress(vid);
        if (!done.length) return;
        const { data } = await getLesson(vid);
        const sentences = ((data?.content as LessonContent | undefined)?.sentences) ?? [];
        for (const s of sentences) {
          if (done.includes(s.id)) pool.push(...(s.quiz ?? []));
        }
      }));
      if (!alive) return;
      setItems(shuffle(pool).slice(0, MAX_ITEMS));
      setReady(true);
    })();
    return () => { alive = false; };
  }, []);

  // Loading
  if (!ready) {
    return (
      <View style={styles.flex}>
        <Stack.Screen options={{ headerShown: false }} />
        <ScreenHeader title="Daily Review" accent={accent} />
        <View style={styles.center}><ActivityIndicator color={colors.text2} /></View>
      </View>
    );
  }

  // Nothing learned yet
  if (items.length === 0) {
    return (
      <View style={styles.flex}>
        <Stack.Screen options={{ headerShown: false }} />
        <ScreenHeader title="Daily Review" accent={accent} />
        <View style={styles.center}>
          <Text style={styles.bigTitle}>Nothing to review yet</Text>
          <Text style={styles.bigText}>Finish a lesson or two and your review fills up here.</Text>
          <Pressable style={styles.wideBtn} onPress={() => router.back()}>
            <Text style={styles.primaryBtnText}>Back to home</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // Finished the set
  if (index >= items.length) {
    return (
      <View style={styles.flex}>
        <Stack.Screen options={{ headerShown: false }} />
        <ScreenHeader title="Daily Review" accent={accent} />
        <View style={styles.center}>
          <Text style={styles.bigTitle}>Nice — review done</Text>
          <Text style={styles.bigText}>You ran through {items.length} {items.length === 1 ? 'line' : 'lines'} you've already learned.</Text>
          <Pressable style={styles.wideBtn} onPress={() => router.back()}>
            <Text style={styles.primaryBtnText}>Done</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const q = items[index];
  const answered = selected !== null;
  const isLast = index + 1 >= items.length;
  const onNext = () => { setIndex(index + 1); setSelected(null); };

  return (
    <View style={styles.flex}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader title="Daily Review" subtitle={`Mixed · ${items.length} lines you've learned`} accent={accent} />

      <ScrollView style={styles.flex} contentContainerStyle={styles.list}>
        <View style={styles.topRow}>
          <Text style={styles.progress}>{index + 1} / {items.length}</Text>
          <Pressable onPress={() => router.back()} hitSlop={12}><Text style={styles.skipX}>✕</Text></Pressable>
        </View>

        <Text style={styles.prompt}>{q.prompt}</Text>
        <Text style={styles.quizKo}>{q.ko}</Text>
        <Text style={styles.quizRom}>{q.rom}</Text>

        {q.options.map((opt, i) => {
          const correct = i === q.answer_index;
          const isSel = i === selected;
          const show = answered && (correct || isSel);
          return (
            <Pressable
              key={i}
              disabled={answered}
              onPress={() => setSelected(i)}
              style={[styles.option, show && correct && styles.optionCorrect, show && !correct && styles.optionWrong]}
            >
              <View style={[styles.radio, show && correct && styles.radioCorrect]}>
                {show && correct ? <View style={styles.radioDot} /> : null}
              </View>
              <Text style={[styles.optionText, show && correct && { color: colors.good }]}>{opt}</Text>
            </Pressable>
          );
        })}

        {answered && (
          <>
            <View style={styles.explCard}><Text style={styles.explanation}>{q.explanation}</Text></View>
            <Pressable style={[styles.primaryBtn, { backgroundColor: accent }]} onPress={onNext}>
              <Text style={styles.primaryBtnText}>{isLast ? 'Finish →' : 'Next question'}</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  bigTitle: { color: colors.text, fontFamily: font.family.bold, fontWeight: font.weight.bold, fontSize: 20, textAlign: 'center' },
  bigText: { color: colors.text2, fontFamily: font.family.medium, fontWeight: font.weight.medium, fontSize: 14, textAlign: 'center', marginTop: 8, lineHeight: 20 },
  wideBtn: { backgroundColor: accent, alignSelf: 'stretch', marginHorizontal: 8, marginTop: 22, paddingVertical: 15, borderRadius: radius.md, alignItems: 'center' },

  list: { padding: 16, gap: 12, paddingBottom: 36 },

  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progress: { color: colors.text2, fontFamily: font.family.semibold, fontSize: 14 },
  skipX: { color: colors.text2, fontFamily: font.family.semibold, fontSize: 20 },
  prompt: { color: colors.text, fontFamily: font.family.semibold, fontSize: 15, marginTop: 4 },
  quizKo: { color: colors.text, fontFamily: font.family.bold, fontSize: 22, marginTop: 6 },
  quizRom: { color: colors.text2, fontFamily: font.family.regular, fontSize: 14, marginBottom: 6 },

  option: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.divider, borderRadius: radius.sm, padding: 14 },
  optionCorrect: { backgroundColor: colors.goodSoft, borderColor: colors.good },
  optionWrong: { opacity: 0.45 },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.text2, alignItems: 'center', justifyContent: 'center' },
  radioCorrect: { borderColor: colors.good },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.good },
  optionText: { color: colors.text, fontFamily: font.family.medium, fontSize: 15, flex: 1 },

  explCard: { backgroundColor: colors.goodSoft, borderRadius: radius.sm, padding: 12, marginTop: 4 },
  explanation: { color: colors.text, fontFamily: font.family.regular, fontSize: 14, lineHeight: 20 },

  primaryBtn: { marginTop: 12, paddingVertical: 15, borderRadius: radius.md, alignItems: 'center' },
  primaryBtnText: { color: onAccent, fontFamily: font.family.bold, fontWeight: font.weight.bold, fontSize: 15 },
});