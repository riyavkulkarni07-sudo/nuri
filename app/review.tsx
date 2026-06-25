import { Text, StyleSheet, ScrollView } from 'react-native';
import { Stack } from 'expo-router';

export default function Review() {
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: 'Daily Review' }} />
      <Text style={styles.note}>[ Saved-word flashcards — Phase 5 ]</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16 },
  note: { fontSize: 14 },
});