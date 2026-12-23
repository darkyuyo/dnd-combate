import { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { QrCode } from '@/components/QrCode';
import { roomUrl } from '@/lib/config';
import { colors } from '@/theme/colors';
import { fonts } from '@/theme/fonts';

type Props = { code: string; initiallyOpen: boolean };

/** Código grande y QR a /sala/CODIGO. Se puede plegar: quien llega tarde también entra con él. */
export function SharePanel({ code, initiallyOpen }: Props) {
  const [open, setOpen] = useState(initiallyOpen);
  const { width } = useWindowDimensions();
  const url = roomUrl(code);
  const qrSize = Math.min(width >= 900 ? 280 : width - 96, 320);

  return (
    <View style={styles.wrap}>
      <Pressable accessibilityRole="button" onPress={() => setOpen((o) => !o)} style={styles.head}>
        <View>
          <Text style={styles.label}>Código de la sala</Text>
          <Text style={[styles.code, !open && styles.codeSmall]} selectable>
            {code}
          </Text>
        </View>
        <Text style={styles.toggle}>{open ? 'Ocultar QR' : 'Mostrar QR'}</Text>
      </Pressable>
      {open ? (
        <View style={styles.body}>
          <View style={styles.qr}>
            <QrCode value={url} size={qrSize} />
          </View>
          <Text style={styles.url} selectable>
            {url}
          </Text>
          <Text style={styles.muted}>Los jugadores escanean el QR o escriben el código en la pantalla de inicio.</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 12,
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44 },
  label: { color: colors.muted, fontSize: 14, fontFamily: fonts.displayMedium },
  code: { color: colors.gold, fontSize: 56, fontFamily: fonts.display, letterSpacing: 10 },
  codeSmall: { fontSize: 32, letterSpacing: 6 },
  toggle: { color: colors.accent, fontSize: 15, fontFamily: fonts.displayMedium },
  body: { alignItems: 'center', gap: 8 },
  qr: { padding: 8, backgroundColor: '#FFFFFF', borderRadius: 12 },
  url: { color: colors.muted, fontSize: 14 },
  muted: { color: colors.muted, fontSize: 14, textAlign: 'center', maxWidth: 360 },
});
