import { useEffect, useState } from 'react';
import { Text, Pressable, StyleSheet, ScrollView, View, ActivityIndicator } from 'react-native';
import { Link, Stack, useLocalSearchParams } from 'expo-router';
import { getVideos } from '../../lib/data';
import type { Video } from '../../lib/types';

export default function VideoList() {
  const { groupId, groupName } = useLocalSearchParams<{ groupId: string; groupName?: string }>();
  const [videos, setVideos] = useState<Video[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const title = groupName ?? groupId;

  useEffect(() => {
    (async () => {
      const { data, error } = await getVideos(groupId);
      if (error) setError(error.message);
      else setVideos((data as Video[]) ?? []);
    })();
  }, [groupId]);

  if (error) return <View style={styles.centered}><Stack.Screen options={{ title }} /><Text>Couldn't load: {error}</Text></View>;
  if (!videos) return <View style={styles.centered}><Stack.Screen options={{ title }} /><ActivityIndicator /></View>;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title }} />
      {videos.length === 0 && <Text style={styles.empty}>No lessons here yet — coming soon.</Text>}
      {videos.map((v) => (
        <Link key={v.id} href={{ pathname: '/video/[videoId]', params: { videoId: v.id } }} asChild>
          <Pressable style={styles.card}>
            <Text style={styles.title}>{v.title}</Text>
            <Text style={styles.meta}>{v.sentence_count} sentences · {v.difficulty} · {v.topic}</Text>
          </Pressable>
        </Link>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  empty: { fontSize: 15 },
  card: { padding: 16, borderRadius: 12, borderWidth: 1 },
  title: { fontSize: 17, fontWeight: '600' },
  meta: { fontSize: 13, marginTop: 4 },
});