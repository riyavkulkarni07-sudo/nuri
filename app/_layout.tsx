// app/_layout.tsx
import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { ThemeProvider, DarkTheme } from '@react-navigation/native';
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { colors, font } from '../lib/theme';

// Keep the native splash up until Inter is loaded — prevents a font-flash on launch.
SplashScreen.preventAutoHideAsync();

// Dark navigation theme from our tokens. This is what makes EVERY nav surface
// (screen backgrounds, headers, the white flash between transitions) go dark
// instead of React Navigation's default light theme.
const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.bg,
    card: colors.bg,
    text: colors.text,
    border: colors.divider,
    primary: colors.text,
  },
};

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync();
  }, [fontsLoaded]);

  if (!fontsLoaded) return null; // splash stays up

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          headerTitleStyle: { fontFamily: font.family.semibold },
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        {/* The tab bar group — its own header is off; each tab draws its own UI. */}
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />

        {/* Everything else (group/, video/, lesson/, quiz/, complete/) auto-registers
            with the dark header above. Native headers stay ON for now so your
            existing screens keep a back button; I flip them off per-screen as each
            gets its own in-body header during the port. */}
      </Stack>
    </ThemeProvider>
  );
}