// app/(tabs)/explore.tsx
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Image, Pressable, TextInput, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, font, accentFor } from '../../lib/theme';
import { getGroups, getAllVideos, getLesson } from '../../lib/data';

const COMING_SOON: { id: string; name: string }[] = [
  { id: 'blackpink', name: 'BLACKPINK' },
  { id: 'newjeans', name: 'NewJeans' },
  { id: 'ive', name: 'IVE' },
];

type VideoRow = {
  id: string; group_id: string; title: string; youtube_video_id: string;
  source_channel: string; topic: string | null; grammar_focus: string | null;
  difficulty: string; sentence_count: number | null; sort_order: number; published: boolean;
};
type GroupRow = { id: string; name: string; videos?: { count: number }[] };

const thumbUrl = (yt: string) => `https://img.youtube.com/vi/${yt}/hqdefault.jpg`;
function parseSeries(title: string): { title: string } {
  const m = title.match(/^\s*\[([^\]]+)\]\s*(.*)$/);
  return m ? { title: m[2] } : { title };
}

function Thumb({ yt, accent, style, playSize = 30 }: { yt: string; accent: string; style: any; playSize?: number }) {
  const [err, setErr] = useState(false);
  return (
    <View style={[style, { overflow: 'hidden', backgroundColor: accent }]}>
      {!err && <Image source={{ uri: thumbUrl(yt) }} onError={() => setErr(true)} style={StyleSheet.absoluteFill} resizeMode="cover" />}
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <View style={[styles.playCircle, { width: playSize, height: playSize, borderRadius: playSize / 2 }]}>
          <Text style={[styles.playGlyph, { fontSize: playSize * 0.42 }]}>▶</Text>
        </View>
      </View>
    </View>
  );
}

export default function Explore() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [ready, setReady] = useState(false);
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [videos, setVideos] = useState<VideoRow[]>([]);
  const [query, setQuery] = useState('');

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

  const openGroup = (gid: string) => router.push({ pathname: '/list/[filter]/[value]', params: { filter: 'group', value: gid } });

  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  const liveGroups = groups.filter(g => (g.videos?.[0]?.count ?? 0) > 0);
  const soon = COMING_SOON.filter(s => !liveGroups.some(g => g.id === s.id));

  const q = query.trim().toLowerCase();
  const results = q
    ? videos.filter(v =>
        parseSeries(v.title).title.toLowerCase().includes(q) ||
        (v.topic ?? '').toLowerCase().includes(q) ||
        (v.grammar_focus ?? '').toLowerCase().includes(q))
    : [];

  // Newest = 3. (No created_at column → sort_order-desc proxy; see flag.)
  const newest = [...videos].sort((a, b) => b.sort_order - a.sort_order).slice(0, 3);

  // Distinct grammar patterns + counts. Show 2 here; the rest live on /grammar.
  const grammarMap: Record<string, number> = {};
  for (const v of videos) if (v.grammar_focus) grammarMap[v.grammar_focus] = (grammarMap[v.grammar_focus] ?? 0) + 1;
  const grammars = Object.entries(grammarMap);

  // Artist tiles paired into rows of two (proper squares, like Home).
  const artistTiles: React.ReactNode[] = [];
  liveGroups.forEach(g => {
    const cover = videos.find(v => v.group_id === g.id)?.youtube_video_id;
    const count = g.videos?.[0]?.count ?? 0;
    artistTiles.push(
      <Pressable key={g.id} onPress={() => openGroup(g.id)} style={[styles.artist, { backgroundColor: colors.accent }]}>
        {!!cover && <Image source={{ uri: thumbUrl(cover) }} style={StyleSheet.absoluteFill} resizeMode="cover" />}
        <View style={[StyleSheet.absoluteFill, styles.tileOverlay]} />
        <Text style={[styles.artistName, { color: '#fff' }]}>{g.name}</Text>
        <Text style={[styles.artistTag, { color: 'rgba(255,255,255,0.9)' }]}>{count} {count === 1 ? 'video' : 'videos'} →</Text>
      </Pressable>
    );
  });
  soon.forEach(s => {
    artistTiles.push(
      <View key={s.id} style={[styles.artist, styles.artistSoon]}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: accentFor(s.id).accent, opacity: 0.22 }]} />
        <View style={styles.soonPill}><Text style={styles.soonPillText}>COMING SOON</Text></View>
        <Text style={styles.artistName}>{s.name}</Text>
      </View>
    );
  });
  const artistRows: React.ReactNode[][] = [];
  for (let i = 0; i < artistTiles.length; i += 2) artistRows.push(artistTiles.slice(i, i + 2));

  const VideoRowItem = ({ v, i }: { v: VideoRow; i: number }) => {
    const { title } = parseSeries(v.title);
    return (
      <Pressable onPress={() => openVideo(v.id)} style={[styles.vrow, i > 0 && styles.vrowDivider]}>
        <Thumb yt={v.youtube_video_id} accent={accentFor(v.group_id).accent} style={styles.vthumb} />
        <View style={styles.flex1}>
          <Text style={styles.vtitle} numberOfLines={2}>{title}</Text>
          <Text style={styles.vmeta}>{v.sentence_count ?? '—'} sentences  ·  {v.source_channel}</Text>
        </View>
      </Pressable>
    );
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={{ paddingTop: insets.top + 6, paddingHorizontal: 18, paddingBottom: 28 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <Text style={styles.heading}>Explore</Text>

      <View style={styles.search}>
        <Text style={styles.searchGlyph}>🔍</Text>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search a title, topic, or pattern"
          placeholderTextColor={colors.attribution}
          style={styles.searchInput}
          returnKeyType="search"
        />
        {q.length > 0 && (
          <Pressable onPress={() => setQuery('')} hitSlop={10}><Text style={styles.clearGlyph}>✕</Text></Pressable>
        )}
      </View>

      {q ? (
        <View style={{ marginTop: 8 }}>
          {results.length === 0
            ? <Text style={styles.empty}>No matches for "{query}".</Text>
            : results.map((v, i) => <VideoRowItem key={v.id} v={v} i={i} />)}
        </View>
      ) : (
        <>
          <Text style={styles.kicker}>ARTISTS</Text>
          <View style={{ gap: 12 }}>
            {artistRows.map((row, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
                {row.map((t, j) => <View key={j} style={styles.flex1}>{t}</View>)}
                {row.length === 1 && <View style={styles.flex1} />}
              </View>
            ))}
          </View>

          {newest.length > 0 && (
            <>
              <Text style={styles.kicker}>NEWEST</Text>
              <View>{newest.map((v, i) => <VideoRowItem key={v.id} v={v} i={i} />)}</View>
            </>
          )}

          {grammars.length > 0 && (
            <>
              <Text style={styles.kicker}>BROWSE GRAMMAR</Text>
              <View>
                {grammars.slice(0, 2).map(([g, n], i) => (
                  <Pressable
                    key={g}
                    onPress={() => router.push({ pathname: '/grammar/[value]', params: { value: g } })}
                    style={[styles.grow, i > 0 && styles.vrowDivider]}
                  >
                    <Text style={styles.grammarKo}>{g}</Text>
                    <Text style={styles.grammarN}>{n} {n === 1 ? 'video' : 'videos'}  ›</Text>
                  </Pressable>
                ))}
              </View>
              <Pressable onPress={() => router.push('/grammar')} style={styles.seeAll}>
                <Text style={styles.seeAllText}>See all patterns →</Text>
              </Pressable>
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}

const fB = { fontFamily: font.family.bold, fontWeight: font.weight.bold } as const;
const fSB = { fontFamily: font.family.semibold, fontWeight: font.weight.semibold } as const;
const fM = { fontFamily: font.family.medium, fontWeight: font.weight.medium } as const;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex1: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },

  heading: { ...fB, color: colors.text, fontSize: 24, letterSpacing: -0.48, marginTop: 14, marginBottom: 12, marginHorizontal: 2 },

  search: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.divider, borderRadius: radius.md, paddingHorizontal: 14, height: 48 },
  searchGlyph: { fontSize: 15 },
  searchInput: { ...fM, flex: 1, color: colors.text, fontSize: 14.5, padding: 0 },
  clearGlyph: { ...fSB, color: colors.text2, fontSize: 15 },

  kicker: { ...fB, color: colors.text2, fontSize: 11.5, letterSpacing: 1.6, marginTop: 24, marginBottom: 11, marginHorizontal: 2 },
  empty: { ...fM, color: colors.text2, fontSize: 14, textAlign: 'center', marginTop: 32 },

  playCircle: { backgroundColor: 'rgba(14,14,16,0.42)', alignItems: 'center', justifyContent: 'center' },
  playGlyph: { color: '#fff', marginLeft: 1, includeFontPadding: false },

  artist: { aspectRatio: 1, borderRadius: radius.card, padding: 15, justifyContent: 'flex-end', overflow: 'hidden' },
  artistSoon: { borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.card2 },
  tileOverlay: { backgroundColor: 'rgba(0,0,0,0.34)' },
  artistName: { ...fB, color: colors.text, fontSize: 19 },
  artistTag: { ...fSB, fontSize: 12, marginTop: 2 },
  soonPill: { position: 'absolute', top: 13, left: 13, backgroundColor: 'rgba(0,0,0,0.4)', borderWidth: 1, borderColor: colors.divider, paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill },
  soonPillText: { ...fB, color: colors.text2, fontSize: 10, letterSpacing: 1 },

  vrow: { flexDirection: 'row', gap: 13, alignItems: 'center', paddingVertical: 11 },
  vrowDivider: { borderTopWidth: 1, borderTopColor: colors.divider },
  vthumb: { width: 96, height: 60, borderRadius: radius.md },
  vtitle: { ...fSB, color: colors.text, fontSize: 14, lineHeight: 19 },
  vmeta: { ...fM, color: colors.text2, fontSize: 12, marginTop: 3 },

  grow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14 },
  grammarKo: { ...fSB, color: colors.text, fontSize: 15 },
  grammarN: { ...fM, color: colors.attribution, fontSize: 12.5 },
  seeAll: { borderTopWidth: 1, borderTopColor: colors.divider, paddingVertical: 15, alignItems: 'center' },
  seeAllText: { ...fSB, color: colors.accent, fontSize: 14 },
});