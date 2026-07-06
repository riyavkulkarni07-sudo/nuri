// app/(tabs)/index.tsx
import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, Image, Pressable, StyleSheet } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, font, accentFor, dailyAccentIndex, dayOfYear, onAccent } from '../../lib/theme';
import { getGroups, getAllVideos, getLesson } from '../../lib/data';
import { getWatchedMap, getDisplayStreak, getName, type Watched } from '../../lib/storage';

/* ─────────────────────────────────────────────────────────────────────────
   Built to match the lessons screen: NO native modules (no react-native-svg,
   no expo-linear-gradient). Icons are text glyphs; accents are plain inline
   color / borderColor / backgroundColor, exactly like app/lesson/*.
   ───────────────────────────────────────────────────────────────────────── */

const COVER_OVERRIDE: Record<string, string> = {
  // bts: 'PASTE_ALL_MEMBERS_VIDEO_ID_HERE',
};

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
type GroupRow = { id: string; name: string; sort_order: number; videos?: { count: number }[] };

const thumbUrl = (yt: string) => `https://img.youtube.com/vi/${yt}/hqdefault.jpg`;

function parseSeries(title: string): { series: string | null; title: string } {
  const m = title.match(/^\s*\[([^\]]+)\]\s*(.*)$/);
  return m ? { series: m[1], title: m[2] } : { series: null, title };
}

/* ── Thumbnail: image over a solid accent fallback + a glyph play button ── */
function Thumb({ yt, accent, style, playSize = 42 }: { yt?: string; accent: string; style: any; playSize?: number }) {
  const [err, setErr] = useState(false);
  return (
    <View style={[style, { overflow: 'hidden', backgroundColor: accent }]}>
      {!err && !!yt && (
        <Image source={{ uri: thumbUrl(yt) }} onError={() => setErr(true)} style={StyleSheet.absoluteFill} resizeMode="cover" />
      )}
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <View style={[styles.playCircle, { width: playSize, height: playSize, borderRadius: playSize / 2 }]}>
          <Text style={[styles.playGlyph, { fontSize: playSize * 0.42 }]}>▶</Text>
        </View>
      </View>
    </View>
  );
}

export default function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [ready, setReady] = useState(false);
  const [name, setNameState] = useState('');
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [videos, setVideos] = useState<VideoRow[]>([]);
  const [watched, setWatched] = useState<Record<string, Watched>>({});
  const [streak, setStreak] = useState(0);

  useFocusEffect(useCallback(() => {
    let alive = true;
    (async () => {
      const nm = await getName();
      if (!alive) return;
      if (!nm) { router.replace('/welcome'); return; } // first-run gate
      const [g, v, w, s] = await Promise.all([getGroups(), getAllVideos(), getWatchedMap(), getDisplayStreak()]);
      if (!alive) return;
      setNameState(nm);
      setGroups((g.data ?? []) as GroupRow[]);
      setVideos((v.data ?? []) as VideoRow[]);
      setWatched(w ?? {});
      setStreak(s ?? 0);
      setReady(true);
    })();
    return () => { alive = false; };
  }, [router]));

  const openVideo = useCallback(async (videoId: string) => {
    const { data } = await getLesson(videoId);
    const first = (data?.content?.sentences ?? []).find((s: any) => !s.ko.startsWith('<<'));
    if (first) router.push({ pathname: '/lesson/[videoId]/[sentenceId]', params: { videoId, sentenceId: first.id } });
  }, [router]);

  const openTopic = (t: string) => router.push({ pathname: '/list/[filter]/[value]', params: { filter: 'topic', value: t } });
  const openGroup = (gid: string) => router.push({ pathname: '/list/[filter]/[value]', params: { filter: 'group', value: gid } });

  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  // ── derived ──────────────────────────────────────────────────────────────
  const hour = new Date().getHours();
  const greetWord = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const greeting = name ? `${greetWord}, ${name}` : greetWord;

  const liveGroups = groups.filter(g => (g.videos?.[0]?.count ?? 0) > 0);
  const isReturning = Object.keys(watched).length > 0;
  const topics = Array.from(new Set(videos.map(v => v.topic).filter(Boolean))) as string[];

  const coverFor = (gid: string) =>
    COVER_OVERRIDE[gid] ?? videos.find(v => v.group_id === gid)?.youtube_video_id ?? undefined;

  let featured: VideoRow | null = null;
  let featuredAccent = accentFor(undefined).accent;
  if (liveGroups.length) {
    const fg = liveGroups[dailyAccentIndex(liveGroups.length)];
    const pool = videos.filter(v => v.group_id === fg.id);
    if (pool.length) { featured = pool[dayOfYear() % pool.length]; featuredAccent = accentFor(fg.id).accent; }
  }

  // Resume = ONLY the most-recently-opened video, and only if it's unfinished.
  // (Old logic scanned every watched video, so any old half-done one showed forever.)
  let resume: { video: VideoRow; w: Watched } | null = null;
  if (isReturning) {
    const recent = Object.entries(watched).sort((a, b) => b[1].at - a[1].at)[0];
    if (recent && recent[1].index < recent[1].total) {
      const vv = videos.find(v => v.id === recent[0]);
      if (vv) resume = { video: vv, w: recent[1] };
    }
  }

  // Top picks — ALWAYS 3. Prefer unfinished videos from the most-watched artist,
  // then backfill from the rest of the catalog. Excludes Featured + Resume.
  let topPicks: VideoRow[] = [];
  if (isReturning) {
    const tally: Record<string, number> = {};
    for (const [vid] of Object.entries(watched)) {
      const vv = videos.find(v => v.id === vid); if (vv) tally[vv.group_id] = (tally[vv.group_id] ?? 0) + 1;
    }
    const topGroup = Object.entries(tally).sort((a, b) => b[1] - a[1])[0]?.[0];
    const finished = (v: VideoRow) => { const w = watched[v.id]; return !!w && w.index >= w.total; };
    const exclude = new Set([featured?.id, resume?.video.id].filter(Boolean) as string[]);
    const pool = videos.filter(v => !exclude.has(v.id));
    const inTop = (v: VideoRow) => v.group_id === topGroup;
    const ordered = [
      ...pool.filter(v => inTop(v) && !finished(v)),
      ...pool.filter(v => inTop(v) && finished(v)),
      ...pool.filter(v => !inTop(v)),
    ];
    const seen = new Set<string>();
    for (const v of ordered) {
      if (seen.has(v.id)) continue;
      seen.add(v.id);
      topPicks.push(v);
      if (topPicks.length === 3) break;
    }
  }

  const groupName = (gid: string) => groups.find(g => g.id === gid)?.name ?? gid;
  const metaLine = (v: VideoRow, gName: string, withTopic = false) => {
    const parts = [gName, `${v.sentence_count ?? '—'} sentences`];
    if (withTopic && v.topic) parts.push(v.topic);
    return parts.join('  ·  ');
  };

  // ── shared bits ────────────────────────────────────────────────────────
  const StreakChip = () => (
    streak > 0
      ? <View style={styles.streak}><Text style={styles.streakText}>🔥 {streak} day streak</Text></View>
      : <View style={[styles.streak, styles.streakZero]}><Text style={styles.streakZeroText}>0 · start streak</Text></View>
  );

  const Kicker = ({ children, first }: { children: string; first?: boolean }) =>
    <Text style={[styles.kicker, first && styles.kickerFirst]}>{children}</Text>;

  const TopicRail = () => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rail} contentContainerStyle={{ gap: 9, paddingVertical: 2 }}>
      {topics.map(t => (
        <Pressable key={t} onPress={() => openTopic(t)} style={styles.chip}><Text style={styles.chipText}>{t}</Text></Pressable>
      ))}
    </ScrollView>
  );

  const FeaturedCard = () => {
    if (!featured) return null;
    const { series, title } = parseSeries(featured.title);
    return (
      <Pressable onPress={() => openVideo(featured!.id)} style={styles.featured}>
        <Thumb yt={featured.youtube_video_id} accent={featuredAccent} style={styles.featuredThumb} />
        <View style={styles.featuredBody}>
          {!!series && <Text style={styles.eyebrow}>{series}</Text>}
          <Text style={styles.featuredTitle}>{title}</Text>
          <Text style={styles.meta}>{metaLine(featured, groupName(featured.group_id), true)}</Text>
          <Text style={styles.attr}>{featured.source_channel}</Text>
        </View>
      </Pressable>
    );
  };

  const TopPicksList = () => (
    <View>
      {topPicks.map((v, i) => {
        const { title } = parseSeries(v.title);
        return (
          <Pressable key={v.id} onPress={() => openVideo(v.id)} style={[styles.pick, i > 0 && styles.pickDivider]}>
            <Thumb yt={v.youtube_video_id} accent={accentFor(v.group_id).accent} style={styles.pickThumb} playSize={26} />
            <View style={styles.flex1}>
              <Text style={styles.pickTitle}>{title}</Text>
              <Text style={styles.pickMeta}>{metaLine(v, groupName(v.group_id))}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );

  const DailyReviewCard = () => (
    <Pressable onPress={() => router.push('/review')} style={styles.review}>
      <View style={styles.reviewIco}><Text style={styles.reviewIcoGlyph}>↻</Text></View>
      <View style={styles.flex1}>
        <Text style={styles.reviewTitle}>Daily Review</Text>
        <Text style={styles.reviewSub}>A quick mixed quiz from sentences you've already learned.</Text>
      </View>
      <Text style={styles.reviewChev}>›</Text>
    </Pressable>
  );

  const pad = { paddingTop: insets.top + 6, paddingHorizontal: 18, paddingBottom: 24 };

  // ── ONBOARDING (empty watch history) ──────────────────────────────────────
  if (!isReturning) {
    return (
      <ScrollView style={styles.root} contentContainerStyle={pad} showsVerticalScrollIndicator={false}>
        <View style={styles.topbar}>
          <View style={styles.greetWrap}>
            <Text style={styles.greet} numberOfLines={1} adjustsFontSizeToFit>{greeting} 💜</Text>
            <Text style={styles.greetSub}>Ready when you are</Text>
          </View>
          <StreakChip />
        </View>

        <Text style={styles.welcome}>Welcome to Nuri</Text>
        <Text style={styles.tagline}>Learn Korean from the artists you love.</Text>

        <View style={styles.hero}>
          <Text style={styles.heroEye}>GET STARTED</Text>
          <Text style={styles.heroH2}>Let's start your Korean journey</Text>
          <Text style={styles.heroP}>Pick an artist — the video is the lesson.</Text>
        </View>

        <Kicker first>CHOOSE YOUR ARTIST</Kicker>
        <ArtistGrid liveGroups={liveGroups} coverFor={coverFor} onLive={openGroup} />

        {topics.length > 0 && (<><Kicker>BROWSE TOPICS</Kicker><TopicRail /></>)}

        <Kicker>WHY NURI</Kicker>
        <View>
          <WhyRow glyph="♪" title="Real spoken clips" body="Learn from how idols actually talk, not textbook lines." first />
          <WhyRow glyph="◆" title="Chunk by chunk" body="Every sentence is broken into bite-sized pieces you can hear." />
          <WhyRow glyph="✓" title="Understand, then quiz" body="You get it first — the quiz just confirms it stuck." />
        </View>
      </ScrollView>
    );
  }

  // ── RETURNING (with optional Resume above Featured) ───────────────────────
  return (
    <ScrollView style={styles.root} contentContainerStyle={pad} showsVerticalScrollIndicator={false}>
      <View style={styles.topbar}>
        <View style={styles.greetWrap}>
          <Text style={styles.greet} numberOfLines={1} adjustsFontSizeToFit>{greeting} 💜</Text>
        </View>
        <StreakChip />
      </View>

      {resume ? (
        <>
          <Kicker first>RESUME LEARNING</Kicker>
          <ResumeCard resume={resume} onPress={() => openVideo(resume!.video.id)} />
          <Kicker>FEATURED TODAY</Kicker>
        </>
      ) : (
        <Kicker first>FEATURED TODAY</Kicker>
      )}
      <FeaturedCard />

      {topics.length > 0 && (<><Kicker>BROWSE TOPICS</Kicker><TopicRail /></>)}

      {topPicks.length > 0 && (<><Kicker>TOP PICKS FOR YOU</Kicker><TopPicksList /></>)}

      <Kicker>KEEP IT FRESH</Kicker>
      <DailyReviewCard />
    </ScrollView>
  );
}

/* ── sub-components ──────────────────────────────────────────────────────── */
function ArtistGrid({ liveGroups, coverFor, onLive }: {
  liveGroups: GroupRow[]; coverFor: (gid: string) => string | undefined; onLive: (gid: string) => void;
}) {
  const soon = COMING_SOON.filter(s => !liveGroups.some(g => g.id === s.id));
  const tiles: React.ReactNode[] = [];
  liveGroups.forEach(g => {
    const yt = coverFor(g.id);
    tiles.push(
      <Pressable key={g.id} onPress={() => onLive(g.id)} style={[styles.artist, { backgroundColor: colors.accent }]}>
        {!!yt && <Image source={{ uri: thumbUrl(yt) }} style={StyleSheet.absoluteFill} resizeMode="cover" />}
        <View style={[StyleSheet.absoluteFill, styles.tileOverlay]} />
        <Text style={[styles.artistName, { color: '#fff' }]}>{g.name}</Text>
        <Text style={[styles.artistTag, { color: 'rgba(255,255,255,0.9)' }]}>Tap to start →</Text>
      </Pressable>
    );
  });
  soon.forEach(s => {
    tiles.push(
      <View key={s.id} style={[styles.artist, styles.artistSoon]}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: accentFor(s.id).accent, opacity: 0.22 }]} />
        <View style={styles.soonPill}><Text style={styles.soonPillText}>COMING SOON</Text></View>
        <Text style={styles.artistName}>{s.name}</Text>
      </View>
    );
  });
  const rows: React.ReactNode[][] = [];
  for (let i = 0; i < tiles.length; i += 2) rows.push(tiles.slice(i, i + 2));
  return (
    <View style={{ gap: 12 }}>
      {rows.map((row, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
          {row.map((t, j) => <View key={j} style={styles.flex1}>{t}</View>)}
          {row.length === 1 && <View style={styles.flex1} />}
        </View>
      ))}
    </View>
  );
}

function WhyRow({ glyph, title, body, first }: { glyph: string; title: string; body: string; first?: boolean }) {
  return (
    <View style={[styles.whyRow, !first && styles.whyDivider]}>
      <View style={styles.whyIco}><Text style={styles.whyGlyph}>{glyph}</Text></View>
      <View style={styles.flex1}>
        <Text style={styles.whyTitle}>{title}</Text>
        <Text style={styles.whyBody}>{body}</Text>
      </View>
    </View>
  );
}

function ResumeCard({ resume, onPress }: { resume: { video: VideoRow; w: Watched }; onPress: () => void }) {
  const { title } = parseSeries(resume.video.title);
  const pct = resume.w.total > 0 ? Math.round((resume.w.index / resume.w.total) * 100) : 0;
  const minLeft = Math.max(1, resume.w.total - resume.w.index);
  return (
    <View style={styles.resume}>
      <View style={styles.resumeTop}>
        <Thumb yt={resume.video.youtube_video_id} accent={accentFor(resume.video.group_id).accent} style={styles.resumeThumb} playSize={26} />
        <View style={styles.flex1}>
          <Text style={styles.eyebrow}>RESUME LEARNING</Text>
          <Text style={styles.resumeTitle}>{title}</Text>
          <Text style={styles.resumeSub}>Sentence {resume.w.index} of {resume.w.total}</Text>
        </View>
      </View>
      <View style={styles.track}><View style={[styles.fill, { width: `${pct}%` }]} /></View>
      <View style={styles.resumeFoot}>
        <Text style={styles.minLeft}>about {minLeft} min left</Text>
        <Pressable onPress={onPress} style={styles.resumeBtn}>
          <Text style={styles.resumeBtnText}>▶  Resume</Text>
        </Pressable>
      </View>
    </View>
  );
}

/* ── styles (ported from the v6 mockup; all accents inline like lessons) ─── */
const fB = { fontFamily: font.family.bold, fontWeight: font.weight.bold } as const;
const fSB = { fontFamily: font.family.semibold, fontWeight: font.weight.semibold } as const;
const fM = { fontFamily: font.family.medium, fontWeight: font.weight.medium } as const;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  flex1: { flex: 1 },

  topbar: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingHorizontal: 2, paddingTop: 14, paddingBottom: 6 },
  greetWrap: { flex: 1, paddingRight: 10 },
  greet: { ...fB, color: colors.text, fontSize: 25, letterSpacing: -0.48 },
  greetSub: { ...fM, color: colors.text2, fontSize: 14, marginTop: 3 },

  streak: { alignSelf: 'flex-start', marginTop: 4, backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: 'rgba(183,156,255,0.25)', paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill },
  streakText: { ...fSB, color: colors.accent, fontSize: 13 },
  streakZero: { backgroundColor: colors.card2, borderColor: colors.divider },
  streakZeroText: { ...fSB, color: colors.text2, fontSize: 13 },

  kicker: { ...fB, color: '#E4E4EC', fontSize: 13, letterSpacing: 1.4, marginTop: 24, marginBottom: 12, marginHorizontal: 2 },
  kickerFirst: { marginTop: 12 },
  attr: { ...fM, color: colors.attribution, fontSize: 11, marginTop: 5 },
  meta: { ...fM, color: colors.text2, fontSize: 13, marginTop: 4 },

  // play glyph on thumbnails
  playCircle: { backgroundColor: 'rgba(14,14,16,0.42)', alignItems: 'center', justifyContent: 'center' },
  playGlyph: { color: '#fff', marginLeft: 2, includeFontPadding: false },

  // Featured
  featured: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.accent, borderRadius: radius.card, overflow: 'hidden' },
  featuredThumb: { height: 186, width: '100%' },
  featuredBody: { paddingHorizontal: 15, paddingTop: 14, paddingBottom: 15 },
  eyebrow: { ...fB, color: colors.accent, fontSize: 11, letterSpacing: 0.66 },
  featuredTitle: { ...fB, color: colors.text, fontSize: 19, lineHeight: 24, marginTop: 3 },

  // Rail / chips
  rail: { marginHorizontal: -2 },
  chip: { backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accent, paddingHorizontal: 15, paddingVertical: 9, borderRadius: radius.pill },
  chipText: { ...fSB, color: colors.accent, fontSize: 13 },

  // Top picks
  pick: { flexDirection: 'row', gap: 13, alignItems: 'center', paddingVertical: 9 },
  pickDivider: { borderTopWidth: 1, borderTopColor: colors.divider },
  pickThumb: { width: 104, height: 66, borderRadius: radius.md },
  pickTitle: { ...fSB, color: colors.text, fontSize: 15.5, lineHeight: 20 },
  pickMeta: { ...fM, color: colors.text2, fontSize: 12.5, marginTop: 3 },

  // Daily review
  review: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.card2, borderWidth: 1, borderColor: colors.divider, borderRadius: radius.card, padding: 15, marginTop: 2 },
  reviewIco: { width: 46, height: 46, borderRadius: radius.md, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  reviewIcoGlyph: { color: colors.accent, fontSize: 22, includeFontPadding: false },
  reviewTitle: { ...fB, color: colors.text, fontSize: 16.5 },
  reviewSub: { ...fM, color: colors.text2, fontSize: 12.5, marginTop: 3, lineHeight: 17 },
  reviewChev: { color: colors.accent, fontSize: 26, marginLeft: 'auto', includeFontPadding: false },

  // Onboarding
  welcome: { ...fB, color: colors.text, fontSize: 28, letterSpacing: -0.68, marginTop: 8, marginBottom: 5, marginHorizontal: 2 },
  tagline: { ...fM, color: colors.text2, fontSize: 14.5, marginHorizontal: 2, lineHeight: 20 },
  hero: { backgroundColor: colors.accent, borderRadius: radius.lg, paddingHorizontal: 20, paddingTop: 22, paddingBottom: 24, marginTop: 16 },
  heroEye: { ...fB, color: onAccent, fontSize: 11.5, letterSpacing: 1.5, opacity: 0.72 },
  heroH2: { ...fB, color: onAccent, fontSize: 21, letterSpacing: -0.42, lineHeight: 27, marginTop: 9 },
  heroP: { ...fM, color: onAccent, fontSize: 14, marginTop: 7, opacity: 0.85, lineHeight: 20 },

  // Artist grid
  artist: { aspectRatio: 1, borderRadius: radius.card, padding: 15, justifyContent: 'flex-end', overflow: 'hidden' },
  artistSoon: { borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.card2 },
  tileOverlay: { backgroundColor: 'rgba(0,0,0,0.34)' },
  artistName: { ...fB, color: colors.text, fontSize: 19 },
  artistTag: { ...fSB, fontSize: 12, marginTop: 2 },
  soonPill: { position: 'absolute', top: 13, left: 13, backgroundColor: 'rgba(0,0,0,0.4)', borderWidth: 1, borderColor: colors.divider, paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill },
  soonPillText: { ...fB, color: colors.text2, fontSize: 10, letterSpacing: 1 },

  // Why Nuri
  whyRow: { flexDirection: 'row', gap: 13, alignItems: 'flex-start', paddingVertical: 12 },
  whyDivider: { borderTopWidth: 1, borderTopColor: colors.divider },
  whyIco: { width: 38, height: 38, borderRadius: radius.sm, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  whyGlyph: { color: colors.accent, fontSize: 18, includeFontPadding: false },
  whyTitle: { ...fSB, color: colors.text, fontSize: 14.5 },
  whyBody: { ...fM, color: colors.text2, fontSize: 12.5, marginTop: 2, lineHeight: 17 },

  // Resume
  resume: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.divider, borderRadius: radius.card, padding: 14 },
  resumeTop: { flexDirection: 'row', gap: 13, alignItems: 'center' },
  resumeThumb: { width: 104, height: 66, borderRadius: radius.md },
  resumeTitle: { ...fB, color: colors.text, fontSize: 18, marginTop: 3 },
  resumeSub: { ...fM, color: colors.text2, fontSize: 13, marginTop: 2 },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.card2, overflow: 'hidden', marginTop: 13, marginBottom: 10 },
  fill: { height: 6, backgroundColor: colors.accent, borderRadius: 3 },
  resumeFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  minLeft: { ...fM, color: colors.text2, fontSize: 12.5 },
  resumeBtn: { backgroundColor: colors.accent, paddingHorizontal: 16, paddingVertical: 9, borderRadius: radius.pill },
  resumeBtnText: { ...fB, color: onAccent, fontSize: 13 },
});