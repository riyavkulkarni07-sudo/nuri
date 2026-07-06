// components/SpeakButton.tsx
import { useState, useEffect } from 'react';
import { Pressable, Text, StyleSheet } from 'react-native';
import * as Speech from 'expo-speech';
import { colors, font, accentFor } from '../lib/theme';

type Props = { text: string; groupId?: string | null };

export default function SpeakButton({ text, groupId }: Props) {
  const [speaking, setSpeaking] = useState(false);
  const accent = accentFor(groupId).accent;

  // Stop speech if we leave the screen mid-utterance.
  useEffect(() => () => Speech.stop(), []);

  const onPress = () => {
    if (speaking) {
      Speech.stop();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    Speech.speak(text, {
      language: 'ko-KR',
      onDone: () => setSpeaking(false),
      onStopped: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  };

  return (
    <Pressable onPress={onPress} hitSlop={6} style={[styles.btn, { borderColor: accent }]}>
      <Text style={[styles.text, { color: accent }]}>
        {speaking ? '■ Stop' : '🔊 Hear pronunciation'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: colors.card,
  },
  text: { fontFamily: font.family.semibold, fontSize: 14 },
});