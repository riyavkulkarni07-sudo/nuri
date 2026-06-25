// lib/storage.ts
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