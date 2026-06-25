import { useEffect, useRef, useState, useCallback, type ReactNode } from 'react';
import { Text, View, Pressable, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import YoutubePlayer from 'react-native-youtube-iframe';
import { getVideo, getLesson } from '../../../../lib/data';
import { markSentenceDone, getProgress } from '../../../../lib/storage';
import type { Video, LessonContent, Chunk, Example, QuizItem } from '../../../../lib/types';

function formatTime(s: number) {
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

type SubView = 'chunks' | 'pattern' | 'examples' | 'quiz' | 'summary';

export default function SentenceScreen() {
  const { videoId, sentenceId } = useLocalSearchParams<{ videoId: string; sentenceId: string }>();
  const router = useRouter();

  const [video, setVideo] = useState<Video | null>(null);
  const [content, setContent] = useState<LessonContent | null>(null);
  const [error, setError] = useState<string | null>(null);

  const playerRef = useRef<any>(null);
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const segmentRef = useRef<{ start: number; end: number } | null>(null);
  const armedRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [view, setView] = useState<SubView>('chunks');

  const [qIndex, setQIndex] = useState(0);
  const [qSelected, setQSelected] = useState<number | null>(null);
  const [progress, setProgress] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      const [vRes, lRes] = await Promise.all([getVideo(videoId), getLesson(videoId)]);
      if (vRes.error) return setError(vRes.error.message);
      if (lRes.error) return setError(lRes.error.message);
      setVideo(vRes.data as Video);
      setContent((lRes.data?.content as LessonContent) ?? null);
    })();
  }, [videoId]);

  const clearStopTimer = () => {
    if (stopTimerRef.current) { clearTimeout(stopTimerRef.current); stopTimerRef.current = null; }
  };
  useEffect(() => () => clearStopTimer(), []);

  // Phase 5: when the summary is reached, mark this sentence done and reload persisted progress.
  // Reaching 'summary' happens on quiz finish OR skip, so both paths count the sentence as done.
  useEffect(() => {
    if (view !== 'summary' || !content) return;
    let cancelled = false;
    (async () => {
      await markSentenceDone(videoId, sentenceId);
      const done = await getProgress(videoId);
      if (!cancelled) setProgress(done);
    })();
    return () => { cancelled = true; };
  }, [view, content, videoId, sentenceId]);

  // Best-effort segment stop (revisit on a real device in Phase 7).
  const onChangeState = useCallback((state: string) => {
    if (state === 'playing') {
      const seg = segmentRef.current;
      if (seg && !armedRef.current) {
        armedRef.current = true;
        const ms = Math.max(0, (seg.end - seg.start) * 1000);
        clearStopTimer();
        stopTimerRef.current = setTimeout(() => {
          setPlaying(false);
          segmentRef.current = null;
          armedRef.current = false;
        }, ms);
      }
    }
    if (state === 'ended' || state === 'paused') {
      clearStopTimer();
      armedRef.current = false;
      setPlaying(false);
    }
  }, []);

  const onError = useCallback(() => setError('This video is unavailable.'), []);

  if (error) return <Guard title="Sentence">Couldn't load: {error}</Guard>;
  if (!video || !content) return <Guard title="Sentence"><ActivityIndicator /></Guard>;

  const sentence = content.sentences.find((s) => s.id === sentenceId);
  if (!sentence) return <Guard title="Sentence">Sentence not found.</Guard>;
  if (sentence.ko.startsWith('<<')) {
    return <Guard title="Sentence">This line hasn't been authored yet — it'll be added during curation.</Guard>;
  }

  // Phase 5: gate the end-of-video summary on all AUTHORED (non-placeholder) sentences being done.
  // We're on an authored sentence and reaching its summary means it's done, so count it optimistically
  // (avoids a flash of the "not complete" branch before the async progress load lands).
  const authoredIds = content.sentences
    .filter((s) => !s.ko.startsWith('<<'))
    .map((s) => s.id);
  const doneSet = new Set(progress);
  doneSet.add(sentenceId);
  const authoredDone = authoredIds.filter((id) => doneSet.has(id)).length;
  const videoComplete = authoredIds.every((id) => doneSet.has(id));

  const replayLine = () => {
    if (sentence.timestamp_s == null) return;
    clearStopTimer();
    armedRef.current = false;
    segmentRef.current =
      sentence.end_s != null ? { start: sentence.timestamp_s, end: sentence.end_s } : null;
    playerRef.current?.seekTo(sentence.timestamp_s, true);
    setPlaying(true);
  };
  const openQuiz = () => { setQIndex(0); setQSelected(null); setView('quiz'); };

  return (
    <View style={styles.flex}>
      <Stack.Screen options={{ title: video.title }} />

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
        {sentence.timestamp_s != null && (
          <Pressable style={styles.replayBtn} onPress={replayLine}>
            <Text style={styles.replayText}>▶ Replay line · {formatTime(sentence.timestamp_s)}</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.flex}>
        {view === 'chunks' && (
          <ScrollView style={styles.flex} contentContainerStyle={styles.list}>
            <View style={styles.sentenceBlock}>
              <Text style={styles.sentKo}>{sentence.ko}</Text>
              <Text style={styles.sentRom}>{sentence.rom}</Text>
              <Text style={styles.sentEn}>{sentence.en}</Text>
            </View>
            <Text style={styles.tapLabel}>Tap a chunk to break it down</Text>
            {sentence.chunks.map((c) => (
              <ChunkRow key={c.id} chunk={c} open={openId === c.id}
                onToggle={() => setOpenId(openId === c.id ? null : c.id)} />
            ))}
          </ScrollView>
        )}

        {view === 'pattern' && (
          <ScrollView style={styles.flex} contentContainerStyle={styles.list}>
            <BackRow onBack={() => setView('chunks')} />
            {sentence.patterns.length === 0 ? (
              <Text style={styles.muted}>No pattern for this line.</Text>
            ) : (
              sentence.patterns.slice(0, 1).map((p) => (
                <View key={p.id} style={styles.card}>
                  <Text style={styles.formula}>{p.formula}</Text>
                  <Text style={styles.formulaRom}>{p.formula_rom}</Text>
                  <Text style={styles.cardMeaning}>{p.meaning}</Text>
                  <View style={styles.divider} />
                  <Text style={styles.exKo}>{p.core_example.ko}</Text>
                  <Text style={styles.exRom}>{p.core_example.rom}</Text>
                  <Text style={styles.exEn}>{p.core_example.en}</Text>
                  <Text style={styles.exExpl}>{p.core_example.explanation}</Text>
                </View>
              ))
            )}
          </ScrollView>
        )}

        {view === 'examples' && (
          <ScrollView style={styles.flex} contentContainerStyle={styles.list}>
            <BackRow onBack={() => setView('chunks')} />
            <Text style={styles.muted}>Built from words you just learned — two reuse the pattern.</Text>
            {sentence.examples.map((ex: Example, i) => (
              <View key={i} style={styles.card}>
                {ex.uses_pattern && <View style={styles.badge}><Text style={styles.badgeText}>same pattern</Text></View>}
                <Text style={styles.exKo}>{ex.ko}</Text>
                <Text style={styles.exRom}>{ex.rom}</Text>
                <Text style={styles.exEn}>{ex.en}</Text>
                <Text style={styles.exExpl}>{ex.explanation}</Text>
              </View>
            ))}
          </ScrollView>
        )}

        {view === 'quiz' && (
          <QuizView
            items={sentence.quiz}
            index={qIndex}
            selected={qSelected}
            onSelect={setQSelected}
            onNext={() => {
              if (qIndex + 1 >= sentence.quiz.length) setView('summary');
              else { setQIndex(qIndex + 1); setQSelected(null); }
            }}
            onSkip={() => setView('summary')}
          />
        )}

        {view === 'summary' && (videoComplete ? (
          <ScrollView style={styles.flex} contentContainerStyle={styles.list}>
            <Text style={styles.summaryTitle}>{content.video_summary.title}</Text>
            {content.video_summary.items.map((it, i) => (
              <View key={i} style={styles.summaryRow}>
                <Text style={styles.check}>✓</Text>
                <View style={styles.flex}>
                  <Text style={styles.summaryText}>{it.text}{it.tag ? `  ·  ${it.tag}` : ''}</Text>
                  {it.example && (
                    <Text style={styles.summaryExample}>{it.example.ko} ({it.example.rom}) — {it.example.en}</Text>
                  )}
                </View>
              </View>
            ))}
            <Pressable style={styles.primaryBtn} onPress={() => router.back()}>
              <Text style={styles.primaryBtnText}>Back to video</Text>
            </Pressable>
          </ScrollView>
        ) : (
          // Phase 5 minimal fallback. CANNOT trigger on current data (only s1 is authored, so finishing
          // it = video complete). This branch appears only once a video has 2+ authored sentences and not
          // all are done yet. Intentionally unpolished — design the real "x of N, next sentence" interstitial
          // when you author s2+ (the (b) option you deferred; build_spec §4.8).
          <ScrollView style={styles.flex} contentContainerStyle={styles.list}>
            <Text style={styles.summaryTitle}>Sentence complete</Text>
            <Text style={styles.summaryText}>
              {authoredDone} of {authoredIds.length} sentences done in this video.
            </Text>
            <Pressable style={styles.primaryBtn} onPress={() => router.back()}>
              <Text style={styles.primaryBtnText}>Back to video</Text>
            </Pressable>
          </ScrollView>
        ))}
      </View>

      {view === 'chunks' && (
        <View style={styles.footer}>
          <FooterBtn label="Pattern" onPress={() => setView('pattern')} />
          <FooterBtn label="Examples" onPress={() => setView('examples')} />
          <FooterBtn label="Quiz" onPress={openQuiz} />
        </View>
      )}
    </View>
  );
}

function QuizView({ items, index, selected, onSelect, onNext, onSkip }: {
  items: QuizItem[]; index: number; selected: number | null;
  onSelect: (i: number) => void; onNext: () => void; onSkip: () => void;
}) {
  if (items.length === 0) {
    return (
      <View style={styles.list}>
        <Text style={styles.muted}>No quiz for this line.</Text>
        <Pressable style={styles.primaryBtn} onPress={onSkip}><Text style={styles.primaryBtnText}>See summary</Text></Pressable>
      </View>
    );
  }
  const q = items[index];
  const answered = selected !== null;
  const isLast = index + 1 >= items.length;

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.list}>
      <View style={styles.quizHeader}>
        <Text style={styles.progress}>{index + 1} / {items.length}</Text>
        <Pressable onPress={onSkip} hitSlop={12}><Text style={styles.skipX}>✕</Text></Pressable>
      </View>

      <Text style={styles.prompt}>{q.prompt}</Text>
      <Text style={styles.quizKo}>{q.ko}</Text>
      <Text style={styles.quizRom}>{q.rom}</Text>

      {q.options.map((opt, i) => {
        const correct = i === q.answer_index;
        const show = answered && (correct || i === selected);
        return (
          <Pressable key={i} disabled={answered} onPress={() => onSelect(i)}
            style={[styles.option, show && (correct ? styles.optionCorrect : styles.optionWrong)]}>
            <Text style={styles.optionText}>{opt}{show ? (correct ? '  ✓' : '  ✗') : ''}</Text>
          </Pressable>
        );
      })}

      {answered && (
        <>
          <Text style={styles.explanation}>{q.explanation}</Text>
          <Pressable style={styles.primaryBtn} onPress={onNext}>
            <Text style={styles.primaryBtnText}>{isLast ? 'Finish' : 'Next question'}</Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

function ChunkRow({ chunk, open, onToggle }: { chunk: Chunk; open: boolean; onToggle: () => void }) {
  return (
    <View style={styles.chunkWrap}>
      <Pressable style={styles.chunkRow} onPress={onToggle}>
        <View style={styles.flex}>
          <Text style={styles.chunkKo}>{chunk.ko}</Text>
          <Text style={styles.chunkRom}>{chunk.rom}</Text>
        </View>
        <Text style={styles.chunkMeaning}>{chunk.meaning}</Text>
        <Text style={styles.chevron}>{open ? '▾' : '▸'}</Text>
      </Pressable>
      {open && (
        <View style={styles.breakdown}>
          {chunk.built_from.length > 0 ? (
            <>
              <Text style={styles.builtFromLabel}>Built from:</Text>
              {chunk.built_from.map((p, i) => (
                <Text key={i} style={styles.partLine}>
                  <Text style={styles.partKo}>{p.ko}</Text> ({p.rom}) = {p.meaning}
                </Text>
              ))}
            </>
          ) : (
            <Text style={styles.note}>{chunk.note ?? 'A single word — nothing to break down.'}</Text>
          )}
        </View>
      )}
    </View>
  );
}

function FooterBtn({ label, onPress }: { label: string; onPress: () => void }) {
  return <Pressable style={styles.footerBtn} onPress={onPress}><Text style={styles.footerBtnText}>{label}</Text></Pressable>;
}
function BackRow({ onBack }: { onBack: () => void }) {
  return <Pressable style={styles.backRow} onPress={onBack}><Text style={styles.backText}>← Back to sentence</Text></Pressable>;
}
function Guard({ title, children }: { title: string; children: ReactNode }) {
  return <View style={styles.guard}><Stack.Screen options={{ title }} /><Text style={styles.guardText}>{children}</Text></View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  guard: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  guardText: { fontSize: 15, textAlign: 'center' },

  fixedTop: { padding: 12, gap: 8, borderBottomWidth: 1 },
  replayBtn: { alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1 },
  replayText: { fontSize: 14, fontWeight: '600' },
  sentenceBlock: { gap: 2 },
  sentKo: { fontSize: 18, fontWeight: '600' },
  sentRom: { fontSize: 14 },
  sentEn: { fontSize: 14, fontStyle: 'italic' },
  tapLabel: { fontSize: 13, marginTop: 4, marginBottom: 4 },

  list: { padding: 12, gap: 10, paddingBottom: 28 },
  muted: { fontSize: 13, fontStyle: 'italic' },

  chunkWrap: { borderWidth: 1, borderRadius: 10, overflow: 'hidden' },
  chunkRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  chunkKo: { fontSize: 16 },
  chunkRom: { fontSize: 12 },
  chunkMeaning: { fontSize: 13 },
  chevron: { fontSize: 16, width: 16, textAlign: 'center' },
  breakdown: { padding: 12, borderTopWidth: 1, gap: 2 },
  builtFromLabel: { fontSize: 12, fontWeight: '700', marginBottom: 2, opacity: 0.6 },
  partLine: { fontSize: 14, marginVertical: 1 },
  partKo: { fontWeight: '600' },
  note: { fontSize: 14, fontStyle: 'italic' },

  footer: { flexDirection: 'row', borderTopWidth: 1, paddingVertical: 10, paddingHorizontal: 12, gap: 10, paddingBottom: 20 },
  footerBtn: { flex: 1, alignItems: 'center', paddingVertical: 12, borderWidth: 1, borderRadius: 10 },
  footerBtnText: { fontSize: 14, fontWeight: '600' },

  backRow: { paddingVertical: 4 },
  backText: { fontSize: 14, fontWeight: '600' },

  card: { borderWidth: 1, borderRadius: 12, padding: 14, gap: 3 },
  formula: { fontSize: 18, fontWeight: '700' },
  formulaRom: { fontSize: 14 },
  cardMeaning: { fontSize: 14, marginTop: 2 },
  divider: { height: 1, marginVertical: 8, opacity: 0.4, borderBottomWidth: 1 },
  exKo: { fontSize: 16, fontWeight: '600' },
  exRom: { fontSize: 13 },
  exEn: { fontSize: 13, fontStyle: 'italic' },
  exExpl: { fontSize: 13, marginTop: 4 },
  badge: { alignSelf: 'flex-start', paddingVertical: 3, paddingHorizontal: 8, borderRadius: 999, borderWidth: 1, marginBottom: 4 },
  badgeText: { fontSize: 11, fontWeight: '600' },

  quizHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progress: { fontSize: 14, fontWeight: '600' },
  skipX: { fontSize: 20, fontWeight: '600' },
  prompt: { fontSize: 15, fontWeight: '600', marginTop: 4 },
  quizKo: { fontSize: 20, fontWeight: '700', marginTop: 6 },
  quizRom: { fontSize: 14, marginBottom: 6 },
  option: { borderWidth: 1, borderRadius: 10, padding: 14 },
  optionCorrect: { borderWidth: 2 },
  optionWrong: { borderWidth: 2, opacity: 0.6 },
  optionText: { fontSize: 15 },
  explanation: { fontSize: 14, marginTop: 6 },

  summaryTitle: { fontSize: 20, fontWeight: '700', marginBottom: 6 },
  summaryRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  check: { fontSize: 16, fontWeight: '700', width: 18 },
  summaryText: { fontSize: 15 },
  summaryExample: { fontSize: 13, marginTop: 2 },

  primaryBtn: { marginTop: 14, padding: 14, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
  primaryBtnText: { fontSize: 15, fontWeight: '700' },
});