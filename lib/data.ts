import { supabase } from './supabase';

// groups + a count of each group's PUBLISHED videos, for the Home cards.
// videos(count) embeds the count through the videos.group_id -> groups.id
// relationship; RLS ensures only published videos are counted.
export const getGroups = () =>
  supabase.from('groups').select('*, videos(count)').order('sort_order');

export const getVideos = (groupId: string) =>
  supabase.from('videos').select('*').eq('group_id', groupId).eq('published', true).order('sort_order');

export const getVideo = (videoId: string) =>
  supabase.from('videos').select('*').eq('id', videoId).single();

export const getLesson = (videoId: string) =>
  supabase.from('lessons').select('content').eq('video_id', videoId).single();