// app/complete/[videoId].tsx
// Complete page (end of the flow): the rewarding "You can now understand" list,
// shown when every authored sentence in the video is done. If the user jumped in
// mid-way and earlier lines aren't done yet, a minimal partial fallback shows.

import { useEffect, useState, type ReactNode } from 'react';
import { Text, View, Pressable, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { getVideo, getLesson } from '../../lib/data';
import { getProgress } from '../../lib/storage';
import { colors, font, radius, accentFor, onAccent } from '../../lib/theme';
import type { Video, LessonContent } from '../../lib/types';
import ScreenHeader from '../../components/ScreenHeader';

export default function CompleteScreen() {
  const { videoId } = useLocalSearchParams<{ videoId: string }>();
  const router = useRouter();

  const [video, setVideo] = useState<Video | null>(null);
  const [content, setContent] = useState<LessonContent | null>(null);
  const [done, setDone] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const [vRes, lRes] = await Promise.all([getVideo(videoId), getLesson(videoId)]);
      if (vRes.error) return setError(vRes.error.message);
      if (lRes.error) return setError(lRes.error.message);
      setVideo(vRes.data as Video);
      setContent((lRes.data?.content as LessonContent) ?? null);
      setDone(await getProgress(videoId));
    })();
  }, [videoId]);

  const accent = accentFor(video?.group_id).accent;

  if (error) return <Guard>{`Couldn't load: ${error}`}</Guard>;
  if (!video || !content || !done) return <Guard><ActivityIndicator color={colors.text2} /></Guard>;

  const authoredIds = content.sentences.filter((s) => !s.ko.startsWith('<<')).map((s) => s.id);
  const doneSet = new Set(done);
  const authoredDone = authoredIds.filter((id) => doneSet.has(id)).length;
  const videoComplete = authoredIds.every((id) => doneSet.has(id));
  const firstId = authoredIds[0];

  const watchAgain = () =>
    firstId &&
    router.replace({ pathname: '/lesson/[videoId]/[sentenceId]', params: { videoId, sentenceId: firstId } });
  const done_ = () => router.dismissAll();

  return (
    <View style={styles.flex}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader title={video.title} accent={accent} />
      <ScrollView style={styles.flex} contentContainerStyle={styles.list}>
        {videoComplete ? (
          <>
            <Text style={styles.title}>{content.video_summary.title}</Text>
            {content.video_summary.items.map((it, i) => (
              <View key={i} style={styles.row}>
                <Text style={[styles.check, { color: accent }]}>✓</Text>
                <View style={styles.flex}>
                  <Text style={styles.rowText}>{it.text}{it.tag ? `  ·  ${it.tag}` : ''}</Text>
                  {it.example && (
                    <Text style={styles.rowExample}>
                      {it.example.ko} ({it.example.rom}) — {it.example.en}
                    </Text>
                  )}
                </View>
              </View>
            ))}
          </>
        ) : (
          <>
            <Text style={styles.title}>Nice progress</Text>
            <Text style={styles.rowText}>
              {authoredDone} of {authoredIds.length} sentences done in this video.
            </Text>
          </>
        )}

        <Pressable style={[styles.primaryBtn, { backgroundColor: accent }]} onPress={watchAgain}>
          <Text style={styles.primaryBtnText}>Watch again</Text>
        </Pressable>
        <Pressable style={styles.secondaryBtn} onPress={done_}>
          <Text style={[styles.secondaryBtnText, { color: accent }]}>Done</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

function Guard({ children }: { children: ReactNode }) {
  return (
    <View style={styles.flex}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader title="Complete" />
      <View style={styles.guardInner}><Text style={styles.guardText}>{children}</Text></View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  guardInner: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  guardText: { color: colors.text2, fontFamily: font.family.regular, fontSize: 15, textAlign: 'center' },

  list: { padding: 16, gap: 12, paddingBottom: 36 },
  title: { color: colors.text, fontFamily: font.family.bold, fontSize: 22, marginBottom: 6 },
  row: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  check: { fontFamily: font.family.bold, fontSize: 16, width: 18 },
  rowText: { color: colors.text, fontFamily: font.family.medium, fontSize: 15 },
  rowExample: { color: colors.text2, fontFamily: font.family.regular, fontSize: 13, marginTop: 2 },

  primaryBtn: { marginTop: 16, paddingVertical: 15, borderRadius: radius.md, alignItems: 'center' },
  primaryBtnText: { color: onAccent, fontFamily: font.family.bold, fontSize: 15 },
  secondaryBtn: { paddingVertical: 12, alignItems: 'center' },
  secondaryBtnText: { fontFamily: font.family.semibold, fontSize: 15 },
});