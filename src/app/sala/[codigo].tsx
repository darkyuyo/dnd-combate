import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { getRoomPreview, type RoomPreview } from '@/api/rooms';
import { Button } from '@/components/Button';
import { DmRoom } from '@/components/room/DmRoom';
import { JoinForm } from '@/components/room/JoinForm';
import { PlayerRoom } from '@/components/room/PlayerRoom';
import { Screen } from '@/components/Screen';
import { isValidCode, normalizeCode } from '@/domain/code';
import { useRoom } from '@/hooks/useRoom';
import { errorMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { colors } from '@/theme/colors';

// /sala/CODIGO: el destino del QR. Decide qué mostrar según quién abre la sala:
// el DM ve su sala de espera; un jugador ya unido, la suya; cualquier otro, el formulario para unirse.
export default function RoomScreen() {
  const params = useLocalSearchParams<{ codigo: string }>();
  const raw = typeof params.codigo === 'string' ? params.codigo : '';
  const code = normalizeCode(raw);
  const validCode = isValidCode(code) && raw.length === code.length;

  const [preview, setPreview] = useState<RoomPreview | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  // Incrementarlo vuelve a pedir la vista previa (reintentar, o tras unirse a la sala).
  const [attempt, setAttempt] = useState(0);
  const load = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    if (!validCode) return;
    let active = true;
    getRoomPreview(code).then(
      (p) => {
        if (!active) return;
        setPreview(p);
        setError(null);
      },
      (e: unknown) => active && setError(errorMessage(e)),
    );
    return () => {
      active = false;
    };
  }, [validCode, code, attempt]);

  const title = preview?.name ?? 'Sala';
  let body;
  if (!validCode) {
    body = <Message text={`"${raw}" no es un código de sala válido.`} />;
  } else if (error) {
    body = <Message text={error} action={{ label: 'Reintentar', onPress: load }} />;
  } else if (preview === undefined) {
    body = <ActivityIndicator color={colors.accent} size="large" style={styles.spinner} />;
  } else if (preview === null) {
    body = <Message text={`No existe una sala con el código ${code}.`} />;
  } else if (preview.status === 'closed' && !preview.is_dm && !preview.my_combatant_id) {
    body = <Message text={`La sala ${code} ya se cerró.`} />;
  } else if (preview.is_dm || preview.my_combatant_id) {
    body = <LiveRoom roomId={preview.id} isDm={preview.is_dm} />;
  } else {
    body = <JoinForm preview={preview} onJoined={load} />;
  }

  return (
    <Screen maxWidth={preview?.is_dm ? 1100 : 560}>
      <Stack.Screen options={{ title }} />
      {body}
    </Screen>
  );
}

/** Sala en vivo (solo miembros: el DM o un jugador ya unido). */
function LiveRoom({ roomId, isDm }: { roomId: string; isDm: boolean }) {
  const { state, error, reload } = useRoom(roomId);
  const userId = useUserId();

  if (!state) {
    return error ? (
      <Message text={error} action={{ label: 'Reintentar', onPress: reload }} />
    ) : (
      <ActivityIndicator color={colors.accent} size="large" style={styles.spinner} />
    );
  }
  if (state.room.status === 'closed') {
    return <Message text={isDm ? 'Cerraste esta sala.' : 'El DM cerró la sala. ¡Gracias por jugar!'} />;
  }
  return (
    <View style={styles.live}>
      {error ? <Text style={styles.warn}>Sin conexión: los datos pueden estar desactualizados.</Text> : null}
      {isDm ? <DmRoom state={state} reload={reload} /> : <PlayerRoom state={state} userId={userId} reload={reload} />}
    </View>
  );
}

function useUserId() {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setId(data.session?.user.id ?? null));
  }, []);
  return id;
}

function Message({ text, action }: { text: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={styles.message}>
      <Text style={styles.messageText}>{text}</Text>
      {action ? <Button label={action.label} onPress={action.onPress} /> : null}
      <Button label="Volver al inicio" variant="secondary" onPress={() => router.dismissTo('/')} />
    </View>
  );
}

const styles = StyleSheet.create({
  spinner: { marginTop: 48 },
  live: { gap: 12 },
  warn: { color: colors.danger, fontSize: 14, textAlign: 'center' },
  message: { gap: 16, marginTop: 32 },
  messageText: { color: colors.text, fontSize: 18, textAlign: 'center' },
});
