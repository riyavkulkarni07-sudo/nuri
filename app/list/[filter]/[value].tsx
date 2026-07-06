import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Image, Pressable, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, font, accentFor } from '../../../lib/theme';
import { getGroups, getAllVideos, getLesson } from '../../../lib/data';

/* Shared filtered list. Two modes via the [filter] param:
   - /list/group/<groupId>  → an artist's videos (title = group name)
   - /list/topic/<topic>    → all videos with that topic (title = topic)
   Rows are grouped into difficulty sections (beginner → advanced), matching the
   v6 mockup's Video-list screen. Glyph icons + inline accents (no native svg). */

type VideoRow = {
  id: string; group_id: string; title: string; youtube_video_id: string;
  source_channel: string; topic: string | null; grammar_focus: string | null; difficulty: string;
  sentence_count: number | null; sort_order: number; published: boolean;
};
type GroupRow = { id: string; name: string };

const thumbUrl = (yt: string) => `https://img.youtube.com/vi/${yt}/hqdefault.jpg`;
function parseSeries(title: string): { title: string } {
  const m = title.match(/^\s*\[([^\]]+)\]\s*(.*)$/);
  return m ? { title: m[2] } : { title };
}
const DIFF_ORDER: Record<string, number> = { beginner: 0, intermediate: 1, advanced: 2 };
const DIFF_LABEL: Record<string, string> = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };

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

export default function FilterList() {
  const { filter, value } = useLocalSearchParams<{ filter: string; value: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [ready, setReady] = useState(false);
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [videos, setVideos] = useState<VideoRow[]>([]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [g, v] = await Promise.all([getGroups(), getAllVideos()]);
      if (!alive) return;
      setGroups((g.data ?? []) as GroupRow[]);
      setVideos((v.data ?? []) as VideoRow[]);
      setReady(true);
    })();
    return () => { alive = false; };
  }, []);

  const openVideo = useCallback(async (videoId: string) => {
    const { data } = await getLesson(videoId);
    const first = (data?.content?.sentences ?? []).find((s: any) => !s.ko.startsWith('<<'));
    if (first) router.push({ pathname: '/lesson/[videoId]/[sentenceId]', params: { videoId, sentenceId: first.id } });
  }, [router]);

  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  const isGroup = filter === 'group';
  const matches = (v: VideoRow) =>
    filter === 'group' ? v.group_id === value :
    filter === 'topic' ? v.topic === value :
    filter === 'grammar' ? v.grammar_focus === value : false;
  const filtered = videos
    .filter(matches)
    .sort((a, b) => (DIFF_ORDER[a.difficulty] ?? 9) - (DIFF_ORDER[b.difficulty] ?? 9) || a.sort_order - b.sort_order);

  const groupName = groups.find(g => g.id === value)?.name ?? value;
  const title = isGroup ? groupName : value;
  const accent = accentFor(isGroup ? value : filtered[0]?.group_id).accent;
  const subtitle = `${filtered.length} ${filtered.length === 1 ? 'video' : 'videos'}${isGroup ? ' · beginner → advanced' : ''}`;

  // Group into difficulty sections (in order)
  const sections: { diff: string; items: VideoRow[] }[] = [];
  for (const v of filtered) {
    let sec = sections.find(s => s.diff === v.difficulty);
    if (!sec) { sec = { diff: v.difficulty, items: [] }; sections.push(sec); }
    sec.items.push(v);
  }

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={[styles.head, { paddingTop: insets.top + 10 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.back}>
          <Text style={[styles.backGlyph, { color: accent }]}>‹</Text>
        </Pressable>
        <View style={styles.flex1}>
          <Text style={styles.title} numberOfLines={1}>{title}</Text>
          <Text style={styles.sub}>{subtitle}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {filtered.length === 0 ? (
          <Text style={styles.empty}>No videos here yet.</Text>
        ) : sections.map((sec, si) => (
          <View key={sec.diff}>
            <Text style={[styles.kicker, si === 0 && { marginTop: 16 }]}>{DIFF_LABEL[sec.diff] ?? sec.diff}</Text>
            {sec.items.map((v, i) => {
              const { title: vt } = parseSeries(v.title);
              return (
                <Pressable key={v.id} onPress={() => openVideo(v.id)} style={[styles.vrow, i > 0 && styles.vrowDivider]}>
                  <Thumb yt={v.youtube_video_id} accent={accentFor(v.group_id).accent} />
                  <View style={styles.flex1}>
                    <Text style={styles.vtitle}>{vt}</Text>
                    <Text style={styles.vmeta}>{v.sentence_count ?? '—'} sentences  ·  {v.source_channel}</Text>
                    <View style={styles.diff}><Text style={styles.diffText}>{DIFF_LABEL[v.difficulty] ?? v.difficulty}</Text></View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScrollView>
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

  body: { paddingHorizontal: 18, paddingBottom: 28 },
  empty: { ...fM, color: colors.text2, fontSize: 14, textAlign: 'center', marginTop: 40 },

  kicker: { ...fB, color: colors.text2, fontSize: 11.5, letterSpacing: 1.6, marginTop: 24, marginBottom: 8, marginHorizontal: 2 },

  vrow: { flexDirection: 'row', gap: 13, alignItems: 'center', paddingVertical: 11 },
  vrowDivider: { borderTopWidth: 1, borderTopColor: colors.divider },
  thumb: { width: 96, height: 60, borderRadius: radius.md, overflow: 'hidden' },
  playCircle: { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(14,14,16,0.42)', alignItems: 'center', justifyContent: 'center' },
  playGlyph: { color: '#fff', fontSize: 13, marginLeft: 1, includeFontPadding: false },
  vtitle: { ...fSB, color: colors.text, fontSize: 14, lineHeight: 19 },
  vmeta: { ...fM, color: colors.text2, fontSize: 12, marginTop: 3 },
  diff: { alignSelf: 'flex-start', backgroundColor: colors.accentSoft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, marginTop: 5 },
  diffText: { ...fB, color: colors.accent, fontSize: 10, letterSpacing: 0.5, textTransform: 'uppercase' },
});