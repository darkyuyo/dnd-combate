import { StyleSheet, Text, View } from 'react-native';

import type { RoomState } from '@/api/rooms';
import { PlayerList } from '@/components/PlayerList';
import { colors } from '@/theme/colors';

/** Sala de espera del jugador: quién está y el aviso de que el DM todavía no inicia el combate. */
export function PlayerLobby({ state, userId }: { state: RoomState; userId: string | null }) {
  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.title}>{state.room.name}</Text>
        <Text style={styles.code}>{state.room.code}</Text>
      </View>
      <View style={styles.waiting}>
        <Text style={styles.waitingText}>
          {state.room.status === 'lobby' ? 'Esperando a que el DM inicie el combate…' : 'El combate empezó.'}
        </Text>
      </View>
      <PlayerList combatants={state.combatants} highlightOwnerId={userId} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 20 },
  header: { gap: 4 },
  title: { color: colors.text, fontSize: 28, fontWeight: '700' },
  code: { color: colors.accent, fontSize: 18, fontWeight: '700', letterSpacing: 4 },
  waiting: { padding: 16, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  waitingText: { color: colors.text, fontSize: 17, textAlign: 'center' },
});
