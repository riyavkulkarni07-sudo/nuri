import { useEffect, useState, type ReactNode } from 'react';
import { Text, Pressable, StyleSheet, ScrollView, View, ActivityIndicator } from 'react-native';
import { Link, Stack } from 'expo-router';
import { getGroups } from '../lib/data';
import type { Group } from '../lib/types';

type GroupWithCount = Group & { videos: { count: number }[] };

export default function Home() {
  const [groups, setGroups] = useState<GroupWithCount[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data, error } = await getGroups();
      if (error) setError(error.message);
      else setGroups((data as GroupWithCount[]) ?? []);
    })();
  }, []);

  if (error) return <Centered><Text style={styles.error}>Couldn't load: {error}</Text></Centered>;
  if (!groups) return <Centered><ActivityIndicator /></Centered>;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: 'Learn Korean' }} />
      <Text style={styles.wordmark}>K-pop Korean</Text>
      <Text style={styles.tagline}>Learn Korean from the artists you love</Text>

      {groups.map((g) => {
        const count = g.videos?.[0]?.count ?? 0;
        return (
          <Link
            key={g.id}
            href={{ pathname: '/group/[groupId]', params: { groupId: g.id, groupName: g.name } }}
            asChild
          >
            <Pressable style={styles.card}>
              <Text style={styles.cardTitle}>{g.name}</Text>
              <Text style={styles.cardMeta}>{count} {count === 1 ? 'video' : 'videos'}</Text>
            </Pressable>
          </Link>
        );
      })}

      <Link href="/review" asChild>
        <Pressable style={styles.reviewBtn}>
          <Text style={styles.reviewText}>Daily Review</Text>
        </Pressable>
      </Link>
    </ScrollView>
  );
}

function Centered({ children }: { children: ReactNode }) {
  return (
    <View style={styles.centered}>
      <Stack.Screen options={{ title: 'Learn Korean' }} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  wordmark: { fontSize: 24, fontWeight: '700' },
  tagline: { fontSize: 15, marginBottom: 8 },
  card: { padding: 16, borderRadius: 12, borderWidth: 1 },
  cardTitle: { fontSize: 18, fontWeight: '600' },
  cardMeta: { fontSize: 13, marginTop: 4 },
  reviewBtn: { marginTop: 16, padding: 14, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
  reviewText: { fontSize: 15, fontWeight: '600' },
  error: { fontSize: 15 },
});