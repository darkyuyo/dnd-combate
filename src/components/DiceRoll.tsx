import { useEffect, useEffectEvent, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

import { colors } from '@/theme/colors';
import { fonts } from '@/theme/fonts';

/** Una tirada ya resuelta en el servidor: la animación solo la muestra, nunca decide el resultado. */
export type DiceResult = { label: string; d20: number; modifier: number };

type Props = { rolls: DiceResult[] | null; onClose: () => void };

const TUMBLE_MS = 1100;
const AUTO_CLOSE_MS = 3200;

/**
 * Capa sobre la pantalla con el d20 rodando: gira, rebota y va cambiando de número hasta caer en
 * el que salió. Se cierra tocando o sola a los pocos segundos. Con varias tiradas (el DM tirando por
 * todos los enemigos) muestra un dado chico por cada una.
 */
export function DiceRollOverlay({ rolls, onClose }: Props) {
  if (!rolls || rolls.length === 0) return null;
  // Cada tirada nueva vuelve a montar la capa: la animación arranca de cero.
  return <Overlay key={idOf(rolls)} rolls={rolls} onClose={onClose} />;
}

const ids = new WeakMap<object, number>();
let nextId = 0;
function idOf(o: object): number {
  let id = ids.get(o);
  if (id === undefined) {
    id = ++nextId;
    ids.set(o, id);
  }
  return id;
}

function Overlay({ rolls, onClose }: { rolls: DiceResult[]; onClose: () => void }) {
  const [landed, setLanded] = useState(false);
  const close = useEffectEvent(() => onClose());

  useEffect(() => {
    const land = setTimeout(() => setLanded(true), TUMBLE_MS);
    const auto = setTimeout(() => close(), TUMBLE_MS + AUTO_CLOSE_MS);
    return () => {
      clearTimeout(land);
      clearTimeout(auto);
    };
  }, []);

  const single = rolls.length === 1;
  const size = single ? 180 : rolls.length <= 4 ? 96 : 72;

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button"
        accessibilityLabel="Cerrar la tirada">
        <View style={[styles.grid, single ? null : styles.gridMany]}>
          {rolls.map((r, i) => (
            <View key={`${r.label}-${i}`} style={[styles.cell, { width: single ? 260 : size + 40 }]}>
              <D20 size={size} value={r.d20} landed={landed} delay={single ? 0 : i * 60} />
              <Result roll={r} landed={landed} big={single} />
            </View>
          ))}
        </View>
        {landed ? <Text style={styles.hint}>Toca para seguir</Text> : null}
      </Pressable>
    </Modal>
  );
}

function Result({ roll, landed, big }: { roll: DiceResult; landed: boolean; big: boolean }) {
  const total = roll.d20 + roll.modifier;
  const sign = roll.modifier >= 0 ? '+' : '−';
  const tag = roll.d20 === 20 ? '¡Crítico!' : roll.d20 === 1 ? 'Pifia' : null;
  return (
    <View style={[styles.result, { opacity: landed ? 1 : 0 }]}>
      <Text style={[styles.label, big ? styles.labelBig : null]} numberOfLines={1}>{roll.label}</Text>
      <Text style={[styles.total, big ? styles.totalBig : null]}>{total}</Text>
      <Text style={styles.math}>
        d20 {roll.d20} {sign} {Math.abs(roll.modifier)}
      </Text>
      {tag ? <Text style={[styles.tag, roll.d20 === 1 ? styles.tagBad : null]}>{tag}</Text> : null}
    </View>
  );
}

// Geometría del d20 visto de frente (la misma del ícono), en un cuadro de 100 × 100.
const R = 46;
const C = 50;
const p = (x: number, y: number) => `${C + x * R},${C + y * R}`;
const H = 0.866;
const TOP = p(0, -1), UL = p(-H, -0.5), UR = p(H, -0.5), LR = p(H, 0.5), BOT = p(0, 1), LL = p(-H, 0.5);
const IA = p(0, -0.64), IL = p(-0.556, 0.32), IR = p(0.556, 0.32);
const FACES: [string, string][] = [
  [`${TOP} ${UL} ${IA}`, '#8B5CF6'],
  [`${TOP} ${IA} ${UR}`, '#7C3AED'],
  [`${UL} ${IL} ${IA}`, '#6D28D9'],
  [`${UR} ${IA} ${IR}`, '#5B21B6'],
  [`${UL} ${LL} ${IL}`, '#4C1D95'],
  [`${UR} ${IR} ${LR}`, '#3B0F80'],
  [`${IL} ${LL} ${BOT}`, '#3A1478'],
  [`${IL} ${BOT} ${IR}`, '#4A1C96'],
  [`${IR} ${BOT} ${LR}`, '#2E0F66'],
];

function D20({ size, value, landed, delay }: { size: number; value: number; landed: boolean; delay: number }) {
  const [t] = useState(() => new Animated.Value(0));
  const [rolling, setShown] = useState(() => 1 + Math.floor(Math.random() * 20));
  // Vueltas enteras: así el dado termina derecho, con el número legible.
  const [turns] = useState(() => 2 + Math.floor(Math.random() * 2));

  useEffect(() => {
    let cancelled = false;
    let flicker: ReturnType<typeof setInterval> | undefined;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      if (reduce) {
        t.setValue(1);
        return;
      }
      flicker = setInterval(() => setShown(1 + Math.floor(Math.random() * 20)), 70);
      Animated.timing(t, {
        toValue: 1,
        duration: TUMBLE_MS - delay,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    });
    return () => {
      cancelled = true;
      if (flicker) clearInterval(flicker);
    };
  }, [t, delay]);

  const shown = landed ? value : rolling;

  const rotate = t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${turns * 360}deg`] });
  const scale = t.interpolate({ inputRange: [0, 0.55, 0.8, 1], outputRange: [0.35, 1.12, 0.94, 1] });
  // Cae desde arriba y da dos rebotes cada vez más chicos.
  const translateY = t.interpolate({
    inputRange: [0, 0.45, 0.65, 0.8, 0.9, 1],
    outputRange: [-size * 1.2, 0, -size * 0.22, 0, -size * 0.06, 0],
  });

  const crit = landed && value === 20;
  const fumble = landed && value === 1;
  const edge = fumble ? colors.danger : colors.gold;
  return (
    <Animated.View style={{ width: size, height: size, transform: [{ translateY }, { rotate }, { scale }] }}
      accessibilityLabel={landed ? `Salió ${value}` : 'Rodando el dado'}>
      {crit ? <View style={[styles.glow, { borderRadius: size / 2 }]} /> : null}
      <Svg width={size} height={size} viewBox="0 0 100 100">
        {FACES.map(([pts, fill]) => (
          <Polygon key={pts} points={pts} fill={fill} stroke={edge} strokeWidth={1.4} strokeLinejoin="round" />
        ))}
        <Polygon points={`${IA} ${IL} ${IR}`} fill="#9F7AEA" stroke={edge} strokeWidth={1.4} strokeLinejoin="round" />
        <Polygon points={`${TOP} ${UR} ${LR} ${BOT} ${LL} ${UL}`} fill="none" stroke={edge} strokeWidth={2.6}
          strokeLinejoin="round" />
      </Svg>
      <View style={styles.numberWrap} pointerEvents="none">
        <Text style={[styles.number, { fontSize: size * 0.2 }]}>{shown}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 24,
    backgroundColor: 'rgba(8, 6, 20, 0.82)',
  },
  grid: { alignItems: 'center', justifyContent: 'center' },
  gridMany: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, maxWidth: 640 },
  cell: { alignItems: 'center', gap: 10 },
  numberWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingTop: '8%' },
  number: { color: colors.gold, fontFamily: fonts.display, textShadowColor: '#2A0E5C', textShadowRadius: 4 },
  glow: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.gold,
    opacity: 0.25,
    transform: [{ scale: 1.25 }],
  },
  result: { alignItems: 'center', gap: 2 },
  label: { color: colors.muted, fontSize: 13, fontFamily: fonts.displayMedium, maxWidth: '100%' },
  labelBig: { fontSize: 18, color: colors.text },
  total: { color: colors.text, fontSize: 26, fontFamily: fonts.display },
  totalBig: { fontSize: 48, color: colors.gold },
  math: { color: colors.muted, fontSize: 13 },
  tag: { color: colors.gold, fontSize: 16, fontFamily: fonts.display, letterSpacing: 1 },
  tagBad: { color: colors.danger },
  hint: { color: colors.muted, fontSize: 14 },
});
