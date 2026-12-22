import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { RoomState } from '@/api/rooms';
import { PlayerList } from '@/components/PlayerList';
import { QrCode } from '@/components/QrCode';
import { roomUrl } from '@/lib/config';
import { colors } from '@/theme/colors';

/** Sala de espera del DM: código grande y QR para compartir, y los jugadores que van entrando. */
export function DmLobby({ state }: { state: RoomState }) {
  const { width } = useWindowDimensions();
  const wide = width >= 900; // notebook: dos columnas
  const url = roomUrl(state.room.code);
  const qrSize = Math.min(wide ? 320 : width - 96, 360);

  return (
    <View style={[styles.wrap, wide && styles.wide]}>
      <View style={[styles.share, wide && styles.col]}>
        <Text style={styles.kicker}>Eres el DM de</Text>
        <Text style={styles.title}>{state.room.name}</Text>
        <Text style={styles.codeLabel}>Código de la sala</Text>
        <Text style={styles.code} selectable>
          {state.room.code}
        </Text>
        <View style={styles.qr}>
          <QrCode value={url} size={qrSize} />
        </View>
        <Text style={styles.url} selectable>
          {url}
        </Text>
        <Text style={styles.muted}>Los jugadores escanean el QR o escriben el código en la pantalla de inicio.</Text>
      </View>
      <View style={wide ? styles.col : undefined}>
        <PlayerList combatants={state.combatants} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 28 },
  wide: { flexDirection: 'row', alignItems: 'flex-start' },
  col: { flex: 1 },
  share: { alignItems: 'center', gap: 8 },
  kicker: { color: colors.muted, fontSize: 15 },
  title: { color: colors.text, fontSize: 28, fontWeight: '700', textAlign: 'center' },
  codeLabel: { color: colors.muted, fontSize: 15, marginTop: 12 },
  code: { color: colors.accent, fontSize: 64, fontWeight: '800', letterSpacing: 12 },
  qr: { padding: 8, backgroundColor: '#FFFFFF', borderRadius: 12, marginTop: 8 },
  url: { color: colors.muted, fontSize: 14 },
  muted: { color: colors.muted, fontSize: 14, textAlign: 'center', maxWidth: 360 },
});
