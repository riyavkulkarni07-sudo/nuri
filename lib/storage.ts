import AsyncStorage from '@react-native-async-storage/async-storage';

export async function markSentenceDone(videoId: string, sentenceId: string) {
  const key = `progress:${videoId}`;
  const done: string[] = JSON.parse((await AsyncStorage.getItem(key)) ?? '[]');
  if (!done.includes(sentenceId)) done.push(sentenceId);
  await AsyncStorage.setItem(key, JSON.stringify(done));
}

export async function getProgress(videoId: string): Promise<string[]> {
  return JSON.parse((await AsyncStorage.getItem(`progress:${videoId}`)) ?? '[]');
}

// --- Display name (onboarding "What should we call you?") ---
const NAME_KEY = 'profile:name';
export async function getName(): Promise<string> {
  return (await AsyncStorage.getItem(NAME_KEY)) ?? '';
}
export async function setName(name: string) {
  await AsyncStorage.setItem(NAME_KEY, name.trim());
}

// --- Recently watched (build_spec §7) ---
// One key holds a map of videoId -> last-opened info, so Home can drive the
// Resume card + Top Picks affinity, and Profile can show Recently Watched.
const WATCHED_KEY = 'watched';
export type Watched = { at: number; sentenceId: string; index: number; total: number };

export async function markWatched(
  videoId: string,
  info: { sentenceId: string; index: number; total: number }
) {
  const map: Record<string, Watched> = JSON.parse((await AsyncStorage.getItem(WATCHED_KEY)) ?? '{}');
  map[videoId] = { at: Date.now(), ...info };
  await AsyncStorage.setItem(WATCHED_KEY, JSON.stringify(map));
  // Lesson-open is the streak trigger (ground truth §5). markWatched IS the
  // lesson-open hook, so touching the streak here means zero edits to the
  // Lesson screen. touchStreak is idempotent per day; don't also call it
  // elsewhere.
  await touchStreak();
}

export async function getWatchedMap(): Promise<Record<string, Watched>> {
  return JSON.parse((await AsyncStorage.getItem(WATCHED_KEY)) ?? '{}');
}

// --- Streak (build_spec_v4 §5 / ground truth §5) ---
const STREAK_KEY = 'streak';
export type Streak = { lastActiveDate: string; streakCount: number; longestStreak: number };

// Local Y/M/D — NOT toISOString() (UTC), which can report the wrong calendar
// day near local midnight (real bug in IST).
function localDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Whole-day distance between two YYYY-MM-DD keys, DST-safe via Math.round.
function daysBetween(fromKey: string, toKey: string): number {
  const [fy, fm, fd] = fromKey.split('-').map(Number);
  const [ty, tm, td] = toKey.split('-').map(Number);
  const from = new Date(fy, fm - 1, fd);
  const to = new Date(ty, tm - 1, td);
  return Math.round((to.getTime() - from.getTime()) / 86400000);
}

export async function getStreak(): Promise<Streak> {
  const raw = await AsyncStorage.getItem(STREAK_KEY);
  return raw ? JSON.parse(raw) : { lastActiveDate: '', streakCount: 0, longestStreak: 0 };
}

// Wired into markWatched above. Returns the updated state.
export async function touchStreak(): Promise<Streak> {
  const today = localDateKey(new Date());
  const prev = await getStreak();

  if (!prev.lastActiveDate) {
    const fresh: Streak = { lastActiveDate: today, streakCount: 1, longestStreak: 1 };
    await AsyncStorage.setItem(STREAK_KEY, JSON.stringify(fresh));
    return fresh;
  }
  if (prev.lastActiveDate === today) return prev;

  const gap = daysBetween(prev.lastActiveDate, today);
  let streakCount: number;
  if (gap === 1) streakCount = prev.streakCount + 1;
  else if (gap <= 0) return prev;
  else streakCount = 1;

  const next: Streak = {
    lastActiveDate: today,
    streakCount,
    longestStreak: Math.max(prev.longestStreak, streakCount),
  };
  await AsyncStorage.setItem(STREAK_KEY, JSON.stringify(next));
  return next;
}

// For the Home chip: alive only if last activity was today or yesterday, else 0.
// READ-ONLY — the reset to 1 happens on the next activity via touchStreak().
export async function getDisplayStreak(): Promise<number> {
  const s = await getStreak();
  if (!s.lastActiveDate) return 0;
  const gap = daysBetween(s.lastActiveDate, localDateKey(new Date()));
  return gap <= 1 ? s.streakCount : 0;
}