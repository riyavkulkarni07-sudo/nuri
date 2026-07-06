// app/quiz/[videoId]/[sentenceId].tsx
// Quiz page ("Can you understand it?"). Mockup-matched colors: radio dots,
// green fill on the correct answer, solid-accent Next. On finish/skip: mark
// done, then playlist-advance to the next sentence's Lesson, or to Complete.

import { useEffect, useState, type ReactNode } from 'react';
import { Text, View, Pressable, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { getVideo, getLesson } from '../../../lib/data';
import { markSentenceDone } from '../../../lib/storage';
import { colors, font, radius, accentFor, onAccent } from '../../../lib/theme';
import type { Video, LessonContent } from '../../../lib/types';
import ScreenHeader from '../../../components/ScreenHeader';

export default function QuizScreen() {
  const { videoId, sentenceId } = useLocalSearchParams<{ videoId: string; sentenceId: string }>();
  const router = useRouter();

  const [video, setVideo] = useState<Video | null>(null);
  const [content, setContent] = useState<LessonContent | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      const [vRes, lRes] = await Promise.all([getVideo(videoId), getLesson(videoId)]);
      if (vRes.error) return setError(vRes.error.message);
      if (lRes.error) return setError(lRes.error.message);
      setVideo(vRes.data as Video);
      setContent((lRes.data?.content as LessonContent) ?? null);
    })();
  }, [videoId]);

  const accent = accentFor(video?.group_id).accent;

  if (error) return <Guard>{`Couldn't load: ${error}`}</Guard>;
  if (!video || !content) return <Guard><ActivityIndicator color={colors.text2} /></Guard>;

  const sentence = content.sentences.find((s) => s.id === sentenceId);
  if (!sentence) return <Guard>Sentence not found.</Guard>;

  const items = sentence.quiz;

  const finishSentence = async () => {
    await markSentenceDone(videoId, sentenceId);
    const authored = content.sentences.filter((s) => !s.ko.startsWith('<<'));
    const i = authored.findIndex((s) => s.id === sentenceId);
    if (i >= 0 && i + 1 < authored.length) {
      router.push({ pathname: '/lesson/[videoId]/[sentenceId]', params: { videoId, sentenceId: authored[i + 1].id } });
    } else {
      router.push({ pathname: '/complete/[videoId]', params: { videoId } });
    }
  };

  if (items.length === 0) {
    return (
      <View style={styles.flex}>
        <Stack.Screen options={{ headerShown: false }} />
        <ScreenHeader title="Can you understand it?" subtitle={video.title} accent={accent} />
        <View style={styles.list}>
          <Text style={styles.muted}>No quiz for this line.</Text>
          <Pressable style={[styles.primaryBtn, { backgroundColor: accent }]} onPress={finishSentence}>
            <Text style={styles.primaryBtnText}>Continue →</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const q = items[index];
  const answered = selected !== null;
  const isLast = index + 1 >= items.length;

  const onNext = () => {
    if (isLast) finishSentence();
    else { setIndex(index + 1); setSelected(null); }
  };

  return (
    <View style={styles.flex}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader title="Can you understand it?" subtitle={video.title} accent={accent} />

      <ScrollView style={styles.flex} contentContainerStyle={styles.list}>
        <View style={styles.topRow}>
          <Text style={styles.progress}>{index + 1} / {items.length}</Text>
          <Pressable onPress={finishSentence} hitSlop={12}><Text style={styles.skipX}>✕</Text></Pressable>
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
            <View style={styles.explCard}>
              <Text style={styles.explanation}>{q.explanation}</Text>
            </View>
            <Pressable style={[styles.primaryBtn, { backgroundColor: accent }]} onPress={onNext}>
              <Text style={styles.primaryBtnText}>{isLast ? 'Finish →' : 'Next question'}</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Guard({ children }: { children: ReactNode }) {
  return (
    <View style={styles.flex}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader title="Can you understand it?" />
      <View style={styles.guardInner}><Text style={styles.guardText}>{children}</Text></View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  guardInner: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  guardText: { color: colors.text2, fontFamily: font.family.regular, fontSize: 15, textAlign: 'center' },

  list: { padding: 16, gap: 12, paddingBottom: 36 },
  muted: { color: colors.text2, fontFamily: font.family.regular, fontSize: 13 },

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
  primaryBtnText: { color: onAccent, fontFamily: font.family.bold, fontSize: 15 },
});