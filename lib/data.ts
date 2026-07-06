import { supabase } from './supabase';

// Tiny in-session cache: re-visiting a video's row across the
// Lesson -> Examples -> Quiz -> Complete pages no longer re-fetches, so the
// spinner flash between pages goes away. Cleared on app restart, which is fine
// because lesson content is static within a session. Call clearLessonCache()
// if you ever need to force a refetch (e.g. after republishing while testing).
const videoCache = new Map<string, any>();
const lessonCache = new Map<string, any>();

// groups + a count of each group's PUBLISHED videos, for the Home cards.
export const getGroups = () =>
  supabase.from('groups').select('*, videos(count)').order('sort_order');

export const getVideos = (groupId: string) =>
  supabase.from('videos').select('*').eq('group_id', groupId).eq('published', true).order('sort_order');

// All published videos across groups — for Home (featured pick + recently watched).
export const getAllVideos = () =>
  supabase.from('videos').select('*').eq('published', true).order('sort_order');

export const getVideo = async (videoId: string) => {
  const hit = videoCache.get(videoId);
  if (hit) return hit;
  const res = await supabase.from('videos').select('*').eq('id', videoId).single();
  if (!res.error) videoCache.set(videoId, res);
  return res;
};

export const getLesson = async (videoId: string) => {
  const hit = lessonCache.get(videoId);
  if (hit) return hit;
  const res = await supabase.from('lessons').select('content').eq('video_id', videoId).single();
  if (!res.error) lessonCache.set(videoId, res);
  return res;
};

export const clearLessonCache = () => {
  videoCache.clear();
  lessonCache.clear();
};