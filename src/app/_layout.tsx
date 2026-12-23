import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { ensureSession } from '@/lib/auth';
import { colors } from '@/theme/colors';
import { fontAssets, fonts } from '@/theme/fonts';

// La pantalla de inicio (el d20) se queda hasta que carga la fuente, para no ver el cambio de letra.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const fontsDone = fontsLoaded || !!fontError;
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

  useEffect(() => {
    if (fontsDone) SplashScreen.hideAsync();
  }, [fontsDone]);

  // Si la fuente falla se sigue con la del sistema: no es motivo para no abrir la app.
  if (!fontsDone) return null;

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
    <GestureHandlerRootView style={styles.root}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.gold,
          headerTitleStyle: { fontFamily: fonts.display, color: colors.text },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      />
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    padding: 24,
    backgroundColor: colors.bg,
  },
  error: { color: colors.danger, fontSize: 16, textAlign: 'center' },
  button: { backgroundColor: colors.primary, borderRadius: 12, paddingHorizontal: 24, paddingVertical: 14 },
  buttonText: { color: colors.onPrimary, fontSize: 18, fontFamily: fonts.display },
});
