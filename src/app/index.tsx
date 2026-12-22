import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { CODE_LENGTH, isValidCode, normalizeCode } from '@/domain/code';
import { colors } from '@/theme/colors';

// Inicio: entrar con el código escrito o crear una sala como DM.
// Para entrar por QR se escanea con la cámara: abre /sala/CODIGO directamente.
export default function Home() {
  const [code, setCode] = useState('');
  const ready = isValidCode(code);
  const enter = () => ready && router.push(`/sala/${code}`);

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Combate D&D' }} />
      <View style={styles.hero}>
        <Text style={styles.title}>Combate D&D</Text>
        <Text style={styles.muted}>Iniciativa, turnos, vida y dados para la mesa.</Text>
      </View>

      <View style={styles.section}>
        <Field
          label="Código de la sala"
          hint="Pídeselo al DM o escanea su QR con la cámara."
          value={code}
          onChangeText={(t) => setCode(normalizeCode(t))}
          placeholder="ABCD"
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={CODE_LENGTH}
          onSubmitEditing={enter}
          returnKeyType="go"
          style={styles.codeInput}
        />
        <Button label="Entrar" onPress={enter} disabled={!ready} />
      </View>

      <View style={styles.divider}>
        <View style={styles.line} />
        <Text style={styles.muted}>o</Text>
        <View style={styles.line} />
      </View>

      <Button label="Crear sala (DM)" variant="secondary" onPress={() => router.push('/crear')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: 6, marginVertical: 24 },
  title: { color: colors.text, fontSize: 34, fontWeight: '800' },
  muted: { color: colors.muted, fontSize: 16 },
  section: { gap: 12 },
  codeInput: { fontSize: 32, fontWeight: '700', letterSpacing: 10, textAlign: 'center' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 8 },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
});
