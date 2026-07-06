// app/examples/[videoId]/[sentenceId].tsx
// Examples page (step 2 of the flow): the 5 example sentences for this line.
// Pushed from the Lesson page's "See examples ->". Ends with "Continue to quiz ->".

import { useEffect, useState, type ReactNode } from 'react';
import { Text, View, Pressable, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { getVideo, getLesson } from '../../../lib/data';
import { colors, font, radius, accentFor, onAccent } from '../../../lib/theme';
import type { Video, LessonContent, Example } from '../../../lib/types';
import ScreenHeader from '../../../components/ScreenHeader';

export default function ExamplesScreen() {
  const { videoId, sentenceId } = useLocalSearchParams<{ videoId: string; sentenceId: string }>();
  const router = useRouter();

  const [video, setVideo] = useState<Video | null>(null);
  const [content, setContent] = useState<LessonContent | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  const goQuiz = () =>
    router.push({ pathname: '/quiz/[videoId]/[sentenceId]', params: { videoId, sentenceId } });

  return (
    <View style={styles.flex}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader title="Examples" subtitle={video.title} accent={accent} />
      <ScrollView style={styles.flex} contentContainerStyle={styles.list}>
        <Text style={styles.muted}>Built from words you just learned — two reuse the grammar pattern.</Text>

        {sentence.examples.map((ex: Example, i) => (
          <View key={i} style={styles.card}>
            {ex.uses_pattern && (
              <View style={[styles.badge, { borderColor: accent }]}>
                <Text style={[styles.badgeText, { color: accent }]}>same pattern</Text>
              </View>
            )}
            <Text style={styles.exKo}>{ex.ko}</Text>
            <Text style={styles.exRom}>{ex.rom}</Text>
            <Text style={[styles.exEn, { color: accent }]}>{ex.en}</Text>
            <Text style={styles.exExpl}>{ex.explanation}</Text>
          </View>
        ))}

        <Pressable style={[styles.primaryBtn, { backgroundColor: accent }]} onPress={goQuiz}>
          <Text style={styles.primaryBtnText}>Continue to quiz →</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

function Guard({ children }: { children: ReactNode }) {
  return (
    <View style={styles.flex}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader title="Examples" />
      <View style={styles.guardInner}><Text style={styles.guardText}>{children}</Text></View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  guardInner: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  guardText: { color: colors.text2, fontFamily: font.family.regular, fontSize: 15, textAlign: 'center' },

  list: { padding: 16, gap: 12, paddingBottom: 36 },
  muted: { color: colors.text2, fontFamily: font.family.regular, fontSize: 13, marginBottom: 4 },

  card: { backgroundColor: colors.card, borderRadius: radius.card, padding: 16, gap: 4 },
  badge: { alignSelf: 'flex-start', paddingVertical: 3, paddingHorizontal: 8, borderRadius: radius.pill, borderWidth: 1, marginBottom: 4 },
  badgeText: { fontFamily: font.family.semibold, fontSize: 11 },
  exKo: { color: colors.text, fontFamily: font.family.semibold, fontSize: 16 },
  exRom: { color: colors.text2, fontFamily: font.family.regular, fontSize: 13 },
  exEn: { fontFamily: font.family.medium, fontSize: 13 },
  exExpl: { color: colors.text2, fontFamily: font.family.regular, fontSize: 13, marginTop: 4 },

  primaryBtn: { marginTop: 16, paddingVertical: 15, borderRadius: radius.md, alignItems: 'center' },
  primaryBtnText: { color: onAccent, fontFamily: font.family.bold, fontSize: 15 },
});