import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { createRoom } from '@/api/rooms';
import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { errorMessage } from '@/lib/errors';
import { colors } from '@/theme/colors';

// DM: pone el nombre de la sala y pasa a la sala de espera, con el código y el QR.
export default function CreateRoom() {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = name.trim().length > 0;

  async function submit() {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      const room = await createRoom(name.trim());
      router.replace(`/sala/${room.code}`);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Crear sala' }} />
      <Field
        label="Nombre de la sala"
        placeholder="La cripta del rey goblin"
        value={name}
        onChangeText={setName}
        maxLength={60}
        autoFocus
        onSubmitEditing={submit}
        returnKeyType="done"
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button label="Crear sala" onPress={submit} disabled={!valid} loading={busy} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  error: { color: colors.danger, fontSize: 16 },
});
