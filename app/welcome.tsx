import React, { useState } from 'react';
import {
  View, Text, TextInput, Pressable, StyleSheet,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, font, onAccent } from '../lib/theme';

// First-run only. Home redirects here when no name is saved (see index.tsx).
// Root-level route => no tab bar, like the other pushed screens.
export default function Welcome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [val, setVal] = useState('');
  const ready = val.trim().length > 0;

  const submit = async () => {
    if (!ready) return;
    // Local import to keep the module graph tiny; setName just writes AsyncStorage.
    const { setName } = await import('../lib/storage');
    await setName(val);
    router.replace('/');
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.body}>
          <Text style={styles.brand}>Nuri</Text>
          <Text style={styles.h1}>What should we call you?</Text>
          <Text style={styles.sub}>We'll use it to say hi. You can change it later.</Text>

          <TextInput
            value={val}
            onChangeText={setVal}
            placeholder="Your name"
            placeholderTextColor={colors.attribution}
            style={styles.input}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={submit}
            maxLength={24}
          />
        </View>

        <Pressable
          onPress={submit}
          disabled={!ready}
          style={[styles.cta, { opacity: ready ? 1 : 0.4, marginBottom: insets.bottom + 18 }]}
        >
          <Text style={styles.ctaText}>Continue</Text>
        </Pressable>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  fill: { flex: 1, paddingHorizontal: 22 },
  body: { flex: 1, justifyContent: 'center' },
  brand: {
    fontFamily: font.family.bold, fontWeight: font.weight.bold,
    color: colors.accent, fontSize: 15, letterSpacing: 2, textTransform: 'uppercase',
    marginBottom: 14,
  },
  h1: {
    fontFamily: font.family.bold, fontWeight: font.weight.bold,
    color: colors.text, fontSize: 27, letterSpacing: -0.675, lineHeight: 34,
  },
  sub: {
    fontFamily: font.family.medium, fontWeight: font.weight.medium,
    color: colors.text2, fontSize: 14.5, marginTop: 10, lineHeight: 20,
  },
  input: {
    fontFamily: font.family.semibold, fontWeight: font.weight.semibold,
    color: colors.text, fontSize: 17,
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.divider,
    borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 15, marginTop: 26,
  },
  cta: {
    backgroundColor: colors.accent, borderRadius: radius.md,
    paddingVertical: 16, alignItems: 'center',
  },
  ctaText: {
    fontFamily: font.family.bold, fontWeight: font.weight.bold,
    color: onAccent, fontSize: 15,
  },
});