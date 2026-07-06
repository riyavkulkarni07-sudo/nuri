// app/lesson/[videoId]/[sentenceId].tsx
// Lesson page: custom in-body header + pinned player + filled Replay + Speak,
// then sentence -> chunks -> grammar pattern card -> native tip -> "See examples".

import { useEffect, useRef, useState, useCallback, type ReactNode } from 'react';
import { Text, View, Pressable, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import YoutubePlayer from 'react-native-youtube-iframe';
import { getVideo, getLesson } from '../../../lib/data';
import { colors, font, radius, accentFor, onAccent } from '../../../lib/theme';
import { markWatched } from '../../../lib/storage';
import type { Video, LessonContent, Chunk } from '../../../lib/types';
import SpeakButton from '../../../components/SpeakButton';
import ScreenHeader from '../../../components/ScreenHeader';

function formatTime(s: number) {
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

export default function LessonScreen() {
  const { videoId, sentenceId } = useLocalSearchParams<{ videoId: string; sentenceId: string }>();
  const router = useRouter();

  const [video, setVideo] = useState<Video | null>(null);
  const [content, setContent] = useState<LessonContent | null>(null);
  const [error, setError] = useState<string | null>(null);

  const playerRef = useRef<any>(null);
  const stopRef = useRef<{ timeout?: ReturnType<typeof setTimeout>; interval?: ReturnType<typeof setInterval> }>({});
  const [playing, setPlaying] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const accent = accentFor(video?.group_id).accent;
  const accentSoft = accentFor(video?.group_id).accentSoft;

  useEffect(() => {
    (async () => {
      const [vRes, lRes] = await Promise.all([getVideo(videoId), getLesson(videoId)]);
      if (vRes.error) return setError(vRes.error.message);
      if (lRes.error) return setError(lRes.error.message);
      setVideo(vRes.data as Video);
      setContent((lRes.data?.content as LessonContent) ?? null);
    })();
  }, [videoId]);

  const clearStop = () => {
    if (stopRef.current.timeout) clearTimeout(stopRef.current.timeout);
    if (stopRef.current.interval) clearInterval(stopRef.current.interval);
    stopRef.current = {};
  };
  useEffect(() => () => clearStop(), []);

  // Record this as the most-recently-opened video/sentence (powers Home).
  useEffect(() => {
    if (!content) return;
    const authored = content.sentences.filter((s) => !s.ko.startsWith('<<'));
    const idx = authored.findIndex((s) => s.id === sentenceId) + 1;
    if (idx > 0) markWatched(videoId, { sentenceId, index: idx, total: authored.length });
  }, [content, videoId, sentenceId]);

  const onChangeState = useCallback((state: string) => {
    if (state === 'ended' || state === 'paused') {
      clearStop();
      setPlaying(false);
    }
  }, []);

  const onError = useCallback(() => setError('This video is unavailable.'), []);

  if (error) return <Guard>{`Couldn't load: ${error}`}</Guard>;
  if (!video || !content) return <Guard><ActivityIndicator color={colors.text2} /></Guard>;

  const sentence = content.sentences.find((s) => s.id === sentenceId);
  if (!sentence) return <Guard>Sentence not found.</Guard>;
  if (sentence.ko.startsWith('<<')) {
    return <Guard>This line hasn't been authored yet — it'll be added during curation.</Guard>;
  }

  // Header context: "Sentence N of M" across authored lines.
  const authored = content.sentences.filter((s) => !s.ko.startsWith('<<'));
  const nThis = authored.findIndex((s) => s.id === sentenceId) + 1;
  const headerTitle = `${video.group_id.toUpperCase()} · ${video.title}`;
  const headerSub = `Sentence ${nThis} of ${authored.length}`;

  const replayLine = () => {
    if (sentence.timestamp_s == null) return;
    clearStop();
    playerRef.current?.seekTo(sentence.timestamp_s, true);
    setPlaying(true);
    if (sentence.end_s == null) return;
    const end = sentence.end_s;
    stopRef.current.timeout = setTimeout(() => {
      stopRef.current.interval = setInterval(async () => {
        try {
          const t = await playerRef.current?.getCurrentTime?.();
          if (typeof t === 'number' && t >= end) {
            setPlaying(false);
            clearStop();
          }
        } catch {
          // best-effort
        }
      }, 250);
    }, 500);
  };

  const goExamples = () =>
    router.push({ pathname: '/examples/[videoId]/[sentenceId]', params: { videoId, sentenceId } });

  const nativeTip = (sentence as { native_tip?: string }).native_tip;

  return (
    <View style={styles.flex}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader title={headerTitle} subtitle={headerSub} accent={accent} />

      <View style={styles.fixedTop}>
        <YoutubePlayer
          key="yt-player"
          ref={playerRef}
          height={210}
          play={playing}
          videoId={video.youtube_video_id}
          onChangeState={onChangeState}
          onError={onError}
        />
        <View style={styles.controls}>
          {sentence.timestamp_s != null && (
            <Pressable style={[styles.replayBtn, { backgroundColor: accentSoft }]} onPress={replayLine}>
              <Text style={[styles.replayText, { color: accent }]}>
                ▶ Replay line · {formatTime(sentence.timestamp_s)}
              </Text>
            </Pressable>
          )}
          <SpeakButton text={sentence.ko} groupId={video.group_id} />
        </View>
      </View>

      <ScrollView style={styles.flex} contentContainerStyle={styles.list}>
        <View style={styles.sentenceBlock}>
          <Text style={styles.sentKo}>{sentence.ko}</Text>
          <Text style={styles.sentRom}>{sentence.rom}</Text>
          <Text style={[styles.sentEn, { color: accent }]}>{sentence.en}</Text>
        </View>

        <Text style={styles.tapLabel}>Tap a chunk to break it down</Text>
        {sentence.chunks.map((c) => (
          <ChunkRow
            key={c.id}
            chunk={c}
            accent={accent}
            open={openId === c.id}
            onToggle={() => setOpenId(openId === c.id ? null : c.id)}
          />
        ))}

        {sentence.patterns.slice(0, 1).map((p) => (
          <View key={p.id} style={[styles.card, styles.patternCard, { borderColor: accent }]}>
            <Text style={[styles.patternKicker, { color: accent }]}>GRAMMAR PATTERN</Text>
            <Text style={[styles.eyebrow, { color: accent }]}>✨ You'll hear this everywhere</Text>
            <Text style={styles.formula}>{p.formula}</Text>
            <Text style={styles.formulaRom}>{p.formula_rom}</Text>
            <Text style={styles.cardMeaning}>{p.meaning}</Text>
            <View style={styles.divider} />
            <Text style={styles.exKo}>{p.core_example.ko}</Text>
            <Text style={styles.exRom}>{p.core_example.rom}</Text>
            <Text style={[styles.exEn, { color: accent }]}>{p.core_example.en}</Text>
            <Text style={styles.exExpl}>{p.core_example.explanation}</Text>
          </View>
        ))}

        {nativeTip ? (
          <View style={[styles.card, { backgroundColor: accentSoft }]}>
            <Text style={[styles.eyebrow, { color: accent }]}>✦ Sound natural</Text>
            <Text style={styles.tipText}>{nativeTip}</Text>
          </View>
        ) : null}

        <Pressable style={[styles.primaryBtn, { backgroundColor: accent }]} onPress={goExamples}>
          <Text style={styles.primaryBtnText}>See examples →</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

function ChunkRow({ chunk, open, accent, onToggle }: { chunk: Chunk; open: boolean; accent: string; onToggle: () => void }) {
  return (
    <View style={[styles.chunkWrap, open && { borderColor: accent }]}>
      <Pressable style={styles.chunkRow} onPress={onToggle}>
        <View style={styles.flex}>
          <Text style={styles.chunkKo}>{chunk.ko}</Text>
          <Text style={styles.chunkRom}>{chunk.rom}</Text>
        </View>
        <Text style={styles.chunkMeaning}>{chunk.meaning}</Text>
        <Text style={[styles.chevron, { color: accent }]}>{open ? '▾' : '▸'}</Text>
      </Pressable>
      {open && (
        <View style={styles.breakdown}>
          {chunk.built_from.length > 0 ? (
            chunk.built_from.map((p, i) => (
              <View key={i} style={styles.partRow}>
                <View style={styles.partLeft}>
                  <Text style={styles.partKo}>{p.ko}</Text>
                  <Text style={styles.partRom}>{p.rom}</Text>
                </View>
                <Text style={styles.partMeaning}>{p.meaning}</Text>
              </View>
            ))
          ) : (
            <Text style={styles.note}>{chunk.note ?? 'A single word — nothing to break down.'}</Text>
          )}
        </View>
      )}
    </View>
  );
}

function Guard({ children }: { children: ReactNode }) {
  return (
    <View style={styles.guard}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader title="Lesson" />
      <View style={styles.guardInner}><Text style={styles.guardText}>{children}</Text></View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  guard: { flex: 1, backgroundColor: colors.bg },
  guardInner: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  guardText: { color: colors.text2, fontFamily: font.family.regular, fontSize: 15, textAlign: 'center' },

  fixedTop: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12, gap: 10, borderBottomWidth: 1, borderBottomColor: colors.divider, backgroundColor: colors.bg },
  controls: { gap: 8 },
  replayBtn: { alignSelf: 'stretch', paddingVertical: 12, borderRadius: radius.md, alignItems: 'center' },
  replayText: { fontFamily: font.family.semibold, fontSize: 14 },

  list: { padding: 16, gap: 12, paddingBottom: 36 },

  sentenceBlock: { gap: 4, marginBottom: 4 },
  sentKo: { color: colors.text, fontFamily: font.family.bold, fontSize: 26, lineHeight: 34 },
  sentRom: { color: colors.text2, fontFamily: font.family.regular, fontSize: 15 },
  sentEn: { fontFamily: font.family.medium, fontSize: 15 },

  tapLabel: { color: colors.text2, fontFamily: font.family.medium, fontSize: 13, marginBottom: 2 },

  chunkWrap: { borderWidth: 1, borderColor: colors.divider, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.card },
  chunkRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  chunkKo: { color: colors.text, fontFamily: font.family.semibold, fontSize: 16, includeFontPadding: false, backgroundColor: 'transparent' },
  chunkRom: { color: colors.text2, fontFamily: font.family.regular, fontSize: 12, includeFontPadding: false, backgroundColor: 'transparent' },
  chunkMeaning: { color: colors.text2, fontFamily: font.family.regular, fontSize: 13 },
  chevron: { fontSize: 16, width: 16, textAlign: 'center' },
  breakdown: { paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.divider, gap: 8, backgroundColor: colors.card2 },
  partRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  partLeft: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  partKo: { color: colors.text, fontFamily: font.family.semibold, fontSize: 15, includeFontPadding: false, backgroundColor: 'transparent' },
  partRom: { color: colors.text2, fontFamily: font.family.regular, fontSize: 12, includeFontPadding: false, backgroundColor: 'transparent' },
  partMeaning: { color: colors.text2, fontFamily: font.family.regular, fontSize: 13, textAlign: 'right' },
  note: { color: colors.text2, fontFamily: font.family.regular, fontSize: 14, fontStyle: 'italic' },

  card: { backgroundColor: colors.card, borderRadius: radius.card, padding: 16, gap: 4 },
  patternCard: { borderWidth: 1 },
  patternKicker: { fontFamily: font.family.bold, fontSize: 11, letterSpacing: 1.2, marginBottom: 2 },
  eyebrow: { fontFamily: font.family.semibold, fontSize: 13, marginBottom: 4 },
  formula: { color: colors.text, fontFamily: font.family.bold, fontSize: 18 },
  formulaRom: { color: colors.text2, fontFamily: font.family.regular, fontSize: 14 },
  cardMeaning: { color: colors.text, fontFamily: font.family.regular, fontSize: 14, marginTop: 2 },
  divider: { height: 1, backgroundColor: colors.divider, marginVertical: 10 },
  exKo: { color: colors.text, fontFamily: font.family.semibold, fontSize: 16 },
  exRom: { color: colors.text2, fontFamily: font.family.regular, fontSize: 13 },
  exEn: { fontFamily: font.family.medium, fontSize: 13 },
  exExpl: { color: colors.text2, fontFamily: font.family.regular, fontSize: 13, marginTop: 4 },

  tipText: { color: colors.text, fontFamily: font.family.regular, fontSize: 14, lineHeight: 20 },

  primaryBtn: { marginTop: 16, paddingVertical: 15, borderRadius: radius.md, alignItems: 'center' },
  primaryBtnText: { color: onAccent, fontFamily: font.family.bold, fontSize: 15 },
});