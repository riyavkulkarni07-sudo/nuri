// app/(tabs)/profile.tsx
import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, Image, StyleSheet } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, font, accentFor } from '../../lib/theme';
import { getGroups, getAllVideos, getLesson } from '../../lib/data';
import { getName, getStreak, getDisplayStreak, getWatchedMap, getProgress } from '../../lib/storage';
import type { LessonContent } from '../../lib/types';

type VideoRow = {
  id: string; group_id: string; title: string; youtube_video_id: string;
  source_channel: string; sentence_count: number | null;
};
type GroupRow = { id: string; name: string };

const thumbUrl = (yt: string) => `https://img.youtube.com/vi/${yt}/hqdefault.jpg`;
function parseSeries(title: string): { title: string } {
  const m = title.match(/^\s*\[([^\]]+)\]\s*(.*)$/);
  return m ? { title: m[2] } : { title };
}
function relativeTime(ts: number) {
  const days = Math.floor((Date.now() - ts) / 86_400_000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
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

type RecentRow = { video: VideoRow; at: number; pct: number; done: boolean };

export default function Profile() {
  const insets = useSafeAreaInsets();

  const [ready, setReady] = useState(false);
  const [name, setName] = useState('');
  const [streakNow, setStreakNow] = useState(0);
  const [longest, setLongest] = useState(0);
  const [words, setWords] = useState(0);
  const [grammar, setGrammar] = useState(0);
  const [recent, setRecent] = useState<RecentRow[]>([]);
  const [since, setSince] = useState<string | null>(null);
  const [subjectGroup, setSubjectGroup] = useState('');

  useFocusEffect(useCallback(() => {
    let alive = true;
    (async () => {
      const [nm, sFull, sNow, w, gv, gr] = await Promise.all([
        getName(), getStreak(), getDisplayStreak(), getWatchedMap(), getAllVideos(), getGroups(),
      ]);
      const videos = (gv.data ?? []) as VideoRow[];
      const groups = (gr.data ?? []) as GroupRow[];
      const groupName = (gid: string) => groups.find(g => g.id === gid)?.name ?? gid;
      const videoIds = Object.keys(w);

      const wordSet = new Set<string>();
      const patternSet = new Set<string>();
      const doneCounts: Record<string, number> = {};
      await Promise.all(videoIds.map(async (vid) => {
        const done = await getProgress(vid);
        doneCounts[vid] = done.length;
        const { data } = await getLesson(vid);
        const sentences = ((data?.content as LessonContent | undefined)?.sentences) ?? [];
        for (const s of sentences) {
          if (!done.includes(s.id)) continue;
          for (const c of (s.chunks ?? [])) wordSet.add(c.ko);
          for (const p of (s.patterns ?? [])) patternSet.add(p.formula);
        }
      }));

      const recentRows: RecentRow[] = videoIds
        .map(vid => ({ vid, at: w[vid].at, total: w[vid].total || 1 }))
        .sort((a, b) => b.at - a.at)
        .map(({ vid, at, total }) => {
          const video = videos.find(v => v.id === vid);
          if (!video) return null;
          const dc = doneCounts[vid] ?? 0;
          return { video, at, pct: Math.min(100, Math.round((dc / total) * 100)), done: dc >= total };
        })
        .filter(Boolean) as RecentRow[];

      // "Learning X Korean since <month year>" — from the most-watched group + earliest activity.
      const tally: Record<string, number> = {};
      for (const vid of videoIds) { const vv = videos.find(v => v.id === vid); if (vv) tally[vv.group_id] = (tally[vv.group_id] ?? 0) + 1; }
      const topGid = Object.entries(tally).sort((a, b) => b[1] - a[1])[0]?.[0];
      const ats = videoIds.map(vid => w[vid].at);
      const sinceStr = ats.length ? new Date(Math.min(...ats)).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : null;

      if (!alive) return;
      setName(nm);
      setStreakNow(sNow);
      setLongest(sFull.longestStreak);
      setWords(wordSet.size);
      setGrammar(patternSet.size);
      setRecent(recentRows);
      setSince(sinceStr);
      setSubjectGroup(topGid ? groupName(topGid) : '');
      setReady(true);
    })();
    return () => { alive = false; };
  }, []));

  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  const initial = (name.trim()[0] ?? '?').toUpperCase();
  const activePips = Math.min(streakNow, 7);

  return (
    <ScrollView style={styles.root} contentContainerStyle={{ paddingTop: insets.top + 6, paddingHorizontal: 18, paddingBottom: 28 }} showsVerticalScrollIndicator={false}>
      {/* header */}
      <View style={styles.phead}>
        <View style={styles.avatar}><Text style={styles.avatarText}>{initial}</Text></View>
        <View style={styles.flex1}>
          <Text style={styles.pname}>{name || 'You'}</Text>
          {since && subjectGroup
            ? <Text style={styles.since}>Learning {subjectGroup} Korean since {since}</Text>
            : <Text style={styles.since}>Just getting started</Text>}
        </View>
      </View>

      {/* streak */}
      <View style={styles.streakCard}>
        <View style={styles.streakBig}>
          <Text style={styles.streakNum}>🔥 {streakNow}</Text>
          <Text style={styles.streakUnit}>day streak</Text>
          <Text style={styles.streakLong}>longest {longest}</Text>
        </View>
        <View style={styles.pips}>
          {Array.from({ length: 7 }).map((_, i) => (
            <View key={i} style={[styles.pip, i >= 7 - activePips && styles.pipOn]} />
          ))}
        </View>
      </View>

      {/* stats */}
      <Text style={styles.kicker}>PROGRESS</Text>
      <View style={styles.stats}>
        <View style={styles.stat}><Text style={styles.statNum}>{words}</Text><Text style={styles.statLab}>Words learned</Text></View>
        <View style={styles.stat}><Text style={styles.statNum}>{grammar}</Text><Text style={styles.statLab}>Grammar patterns</Text></View>
      </View>

      {/* recently watched */}
      {recent.length > 0 && (
        <>
          <Text style={styles.kicker}>RECENTLY WATCHED</Text>
          <View>
            {recent.slice(0, 4).map(({ video, at, pct, done }, i) => {
              const { title } = parseSeries(video.title);
              return (
                <View key={video.id} style={[styles.vrow, i > 0 && styles.vrowDivider]}>
                  <Thumb yt={video.youtube_video_id} accent={accentFor(video.group_id).accent} />
                  <View style={styles.flex1}>
                    <Text style={styles.vtitle} numberOfLines={1}>{title}</Text>
                    <Text style={styles.vmeta}>{relativeTime(at)}  ·  {done ? 'done' : `${pct}%`}  ·  {video.source_channel}</Text>
                  </View>
                </View>
              );
            })}
          </View>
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

  phead: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 2, paddingTop: 16, paddingBottom: 10 },
  avatar: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  avatarText: { ...fB, color: '#fff', fontSize: 24 },
  pname: { ...fB, color: colors.text, fontSize: 20 },
  since: { ...fM, color: colors.text2, fontSize: 13, marginTop: 2 },

  streakCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.divider, borderRadius: radius.card, padding: 16, marginTop: 6 },
  streakBig: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  streakNum: { ...fB, color: colors.text, fontSize: 26 },
  streakUnit: { ...fM, color: colors.text2, fontSize: 15 },
  streakLong: { ...fM, color: colors.text2, fontSize: 13, marginLeft: 'auto' },
  pips: { flexDirection: 'row', gap: 8, marginTop: 14 },
  pip: { flex: 1, height: 7, borderRadius: 4, backgroundColor: colors.card2 },
  pipOn: { backgroundColor: colors.accent },

  kicker: { ...fB, color: '#E4E4EC', fontSize: 13, letterSpacing: 1.4, marginTop: 24, marginBottom: 12, marginHorizontal: 2 },

  stats: { flexDirection: 'row', gap: 12 },
  stat: { flex: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.divider, borderRadius: radius.card, padding: 16 },
  statNum: { ...fB, color: colors.text, fontSize: 26 },
  statLab: { ...fM, color: colors.text2, fontSize: 12.5, marginTop: 2 },

  playCircle: { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(14,14,16,0.42)', alignItems: 'center', justifyContent: 'center' },
  playGlyph: { color: '#fff', fontSize: 13, marginLeft: 1, includeFontPadding: false },
  vrow: { flexDirection: 'row', gap: 13, alignItems: 'center', paddingVertical: 11 },
  vrowDivider: { borderTopWidth: 1, borderTopColor: colors.divider },
  thumb: { width: 96, height: 60, borderRadius: radius.md, overflow: 'hidden' },
  vtitle: { ...fSB, color: colors.text, fontSize: 14 },
  vmeta: { ...fM, color: colors.text2, fontSize: 12, marginTop: 3 },

  setRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 15, paddingHorizontal: 2 },
  setDivider: { borderTopWidth: 1, borderTopColor: colors.divider },
  setLabel: { ...fM, color: colors.text, fontSize: 15 },
  setValue: { ...fM, color: colors.text2, fontSize: 13 },
});