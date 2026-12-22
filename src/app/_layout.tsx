import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { ensureSession } from '@/lib/auth';
import { colors } from '@/theme/colors';

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    ensureSession()
      .then(() => alive && setReady(true))
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      alive = false;
    };
  }, [attempt]);

  if (!ready) {
    return (
      <View style={styles.center}>
        <StatusBar style="light" />
        {error ? (
          <>
            <Text style={styles.error}>No se pudo conectar: {error}</Text>
            <Pressable style={styles.button} onPress={() => {
                setError(null);
                setAttempt((n) => n + 1);
              }}>
              <Text style={styles.buttonText}>Reintentar</Text>
            </Pressable>
          </>
        ) : (
          <ActivityIndicator color={colors.accent} size="large" />
        )}
      </View>
    );
  }

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.bg },
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    padding: 24,
    backgroundColor: colors.bg,
  },
  error: { color: colors.danger, fontSize: 16, textAlign: 'center' },
  button: { backgroundColor: colors.accent, borderRadius: 12, paddingHorizontal: 24, paddingVertical: 14 },
  buttonText: { color: colors.bg, fontSize: 18, fontWeight: '700' },
});
