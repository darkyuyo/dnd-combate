import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { supabase } from '@/lib/supabase';
import { colors } from '@/theme/colors';

// Etapa 1: solo confirma la sesión anónima. Crear sala / entrar por código o QR llega en la etapa 2.
export default function Home() {
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: 'Combate D&D' }} />
      <Text style={styles.title}>Combate D&D</Text>
      <Text style={styles.muted}>Sesión anónima activa</Text>
      <Text style={styles.mono}>{userId ?? '…'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
  title: { color: colors.text, fontSize: 28, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: 16 },
  mono: { color: colors.accent, fontSize: 13, fontFamily: 'monospace' },
});
