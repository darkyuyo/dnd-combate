import { useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

type Props<T> = {
  items: T[];
  keyOf: (item: T) => string;
  renderItem: (item: T, index: number) => ReactNode;
  /** Orden nuevo, con todas las claves. Si devuelve false (falló), se vuelve al orden anterior. */
  onReorder: (keys: string[]) => Promise<boolean>;
  /** Por fila: false mientras no se pueda arrastrar (por ejemplo, con el editor de vida abierto). */
  canDrag?: (item: T) => boolean;
  gap?: number;
};

// En el celular se mantiene apretada la tarjeta y después se arrastra: así no choca con el scroll.
// En la web, con el mouse, basta con arrastrarla unos píxeles.
const LONG_PRESS_MS = 250;
const WEB_MIN_DISTANCE = 6;
const IS_WEB = Platform.OS === 'web';

type Drag = {
  order: SharedValue<string[]>;
  heights: SharedValue<Record<string, number>>;
  active: SharedValue<string | null>;
  target: SharedValue<number>;
  dragY: SharedValue<number>;
  gap: number;
};

/**
 * Lista que se ordena arrastrando las filas. Mientras se arrastra, las demás se corren para hacer
 * lugar; al soltar se muestra el orden nuevo enseguida y se avisa con `onReorder`.
 */
export function DraggableList<T>({ items, keyOf, renderItem, onReorder, canDrag, gap = 10 }: Props<T>) {
  const serverKeys = items.map(keyOf);
  const serverKey = serverKeys.join('|');
  // Orden propio hasta que llegue el del servidor (o falle el cambio).
  const [local, setLocal] = useState<{ base: string; keys: string[] } | null>(null);
  const keys = local && local.base === serverKey ? local.keys : serverKeys;
  const byKey = new Map(items.map((it) => [keyOf(it), it]));

  const drag: Drag = {
    order: useSharedValue(keys),
    heights: useSharedValue<Record<string, number>>({}),
    active: useSharedValue<string | null>(null),
    target: useSharedValue(-1),
    dragY: useSharedValue(0),
    gap,
  };
  const { order, active, target, dragY } = drag;

  const commit = (next: string[]) => {
    setLocal({ base: serverKey, keys: next });
    order.set(next);
    active.set(null);
    target.set(-1);
    dragY.set(0);
    onReorder(next).then((ok) => {
      if (!ok) setLocal(null);
    });
  };
  const cancel = () => {
    active.set(null);
    target.set(-1);
  };

  return (
    <View style={{ gap }}>
      {keys.map((k, i) => {
        const item = byKey.get(k);
        if (item === undefined) return null;
        return (
          <Row key={k} id={k} keys={keys} drag={drag} enabled={canDrag ? canDrag(item) : true}
            onDrop={commit} onCancel={cancel}>
            {renderItem(item, i)}
          </Row>
        );
      })}
    </View>
  );
}

type RowProps = {
  id: string;
  keys: string[];
  drag: Drag;
  enabled: boolean;
  onDrop: (keys: string[]) => void;
  onCancel: () => void;
  children: ReactNode;
};

function topOf(order: string[], heights: Record<string, number>, index: number, gap: number) {
  'worklet';
  let top = 0;
  for (let i = 0; i < index; i++) top += (heights[order[i] ?? ''] ?? 0) + gap;
  return top;
}

function Row({ id, keys, drag, enabled, onDrop, onCancel, children }: RowProps) {
  const { order, heights, active, target, dragY, gap } = drag;

  const pan = usePanGesture({
    enabled,
    minDistance: IS_WEB ? WEB_MIN_DISTANCE : undefined,
    activateAfterLongPress: IS_WEB ? undefined : LONG_PRESS_MS,
    onActivate: () => {
      'worklet';
      // El orden con que se dibujó la lista: el de referencia para calcular las posiciones.
      order.set(keys);
      active.set(id);
      target.set(keys.indexOf(id));
      dragY.set(0);
    },
    onUpdate: (e) => {
      'worklet';
      if (active.get() !== id) return;
      dragY.set(e.translationY);
      const list = order.get();
      const from = list.indexOf(id);
      const h = heights.get();
      const center = topOf(list, h, from, gap) + e.translationY + (h[id] ?? 0) / 2;
      // Va antes de cada fila cuyo centro quede por debajo del centro de la que se arrastra.
      let to = 0;
      for (let i = 0; i < list.length; i++) {
        if (i === from) continue;
        if (topOf(list, h, i, gap) + (h[list[i] ?? ''] ?? 0) / 2 < center) to++;
      }
      target.set(to);
    },
    onDeactivate: () => {
      'worklet';
      if (active.get() !== id) return;
      const list = order.get();
      const from = list.indexOf(id);
      const to = target.get();
      if (to < 0 || to === from) {
        dragY.set(withTiming(0, { duration: 150 }, () => scheduleOnRN(onCancel)));
        return;
      }
      const next = list.filter((k) => k !== id);
      next.splice(to, 0, id);
      const h = heights.get();
      const landing = topOf(next, h, to, gap) - topOf(list, h, from, gap);
      dragY.set(withTiming(landing, { duration: 150 }, () => scheduleOnRN(onDrop, next)));
    },
  });

  const style = useAnimatedStyle(() => {
    const dragging = active.get() === id;
    if (dragging) {
      return { zIndex: 10, transform: [{ translateY: dragY.get() }, { scale: withSpring(1.03) }], opacity: 0.95 };
    }
    let shift = 0;
    const list = order.get();
    const activeId = active.get();
    const a = activeId === null ? -1 : list.indexOf(activeId);
    const t = target.get();
    if (a >= 0 && t >= 0) {
      const me = list.indexOf(id);
      const room = (heights.get()[activeId ?? ''] ?? 0) + gap;
      if (a < t && me > a && me <= t) shift = -room;
      else if (a > t && me >= t && me < a) shift = room;
    }
    // Al soltar, el orden nuevo ya está dibujado: las filas vuelven a su lugar sin animación.
    const y = activeId === null ? 0 : withTiming(shift, { duration: 160 });
    return { zIndex: 0, transform: [{ translateY: y }, { scale: 1 }], opacity: 1 };
  });

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        style={[style, styles.row]}
        onLayout={(e) => {
          const h = e.nativeEvent.layout.height;
          if (heights.get()[id] !== h) heights.set({ ...heights.get(), [id]: h });
        }}>
        {children}
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  row: Platform.select({ web: { cursor: 'grab' } as object, default: {} }),
});
