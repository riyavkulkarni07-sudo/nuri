import { useEffect, useState } from 'react';
import { Text, Pressable, StyleSheet, ScrollView, View, ActivityIndicator } from 'react-native';
import { Link, Stack, useLocalSearchParams } from 'expo-router';
import YoutubePlayer from 'react-native-youtube-iframe';
import { getVideo, getLesson } from '../../lib/data';
import type { Video, LessonContent, Sentence } from '../../lib/types';

export default function LessonOverview() {
  const { videoId } = useLocalSearchParams<{ videoId: string }>();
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

  if (error) return <View style={styles.centered}><Stack.Screen options={{ title: 'Lesson' }} /><Text>Couldn't load: {error}</Text></View>;
  if (!video || !content) return <View style={styles.centered}><Stack.Screen options={{ title: 'Lesson' }} /><ActivityIndicator /></View>;

  const sentences = content.sentences ?? [];
  const isPlaceholder = (s: Sentence) => s.ko.startsWith('<<');

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: video.title }} />

      {/* Embedded video up top (preview only — no seek here) */}
      <YoutubePlayer height={200} videoId={video.youtube_video_id} />

      <View style={styles.chips}>
        {video.topic ? <Chip label={video.topic} /> : null}
        {video.grammar_focus ? <Chip label={video.grammar_focus} /> : null}
        <Chip label={video.difficulty} />
      </View>

      <Text style={styles.heading}>Sentences to learn ({sentences.length})</Text>
      {video.coverage_note ? <Text style={styles.coverage}>{video.coverage_note}</Text> : null}

      {sentences.map((s, i) => {
        const placeholder = isPlaceholder(s);
        return (
          <Link
            key={s.id}
            href={{ pathname: '/video/[videoId]/sentence/[sentenceId]', params: { videoId, sentenceId: s.id } }}
            asChild
          >
            <Pressable style={[styles.row, placeholder && styles.rowMuted]}>
              {placeholder ? (
                <Text style={styles.mutedText}>{i + 1}. (not yet authored)</Text>
              ) : (
                <>
                  <Text style={styles.rowKo} numberOfLines={1}>{i + 1}. {s.ko}</Text>
                  <Text style={styles.rowRom} numberOfLines={1}>{s.rom}</Text>
                </>
              )}
            </Pressable>
          </Link>
        );
      })}
    </ScrollView>
  );
}

function Chip({ label }: { label: string }) {
  return <View style={styles.chip}><Text style={styles.chipText}>{label}</Text></View>;
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1 },
  chipText: { fontSize: 13 },
  heading: { fontSize: 16, fontWeight: '600', marginTop: 8 },
  coverage: { fontSize: 13, marginBottom: 4 },
  row: { padding: 14, borderRadius: 10, borderWidth: 1 },
  rowMuted: { opacity: 0.5 },
  rowKo: { fontSize: 16 },
  rowRom: { fontSize: 13, marginTop: 2 },
  mutedText: { fontSize: 15, fontStyle: 'italic' },
});