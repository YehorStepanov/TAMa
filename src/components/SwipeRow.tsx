import { useRef, useState, type ReactNode } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, r } from '@/theme';

export type SwipeAction = { label: string; icon: keyof typeof Ionicons.glyphMap; color: string; onTrigger: () => void };

const REVEAL = 96; // larghezza del pulsante che compare

// Una riga che si trascina di lato (come nelle app di posta): sotto compare l'azione, e se trascini fino in fondo scatta da sola.
// `swipeLeft` = azione a destra (si trascina verso sinistra); `swipeRight` = azione a sinistra.
export function SwipeRow({ children, swipeLeft, swipeRight }: { children: ReactNode; swipeLeft?: SwipeAction; swipeRight?: SwipeAction }) {
  const x = useRef(new Animated.Value(0)).current;
  const value = useRef(0);
  const start = useRef(0);
  const [width, setWidth] = useState(0);
  const [open, setOpen] = useState<'left' | 'right' | null>(null);
  const cfg = useRef({ swipeLeft, swipeRight, width });
  cfg.current = { swipeLeft, swipeRight, width };

  x.addListener(({ value: v }) => {
    value.current = v;
  });

  function settle(to: number, then?: () => void) {
    Animated.spring(x, { toValue: to, friction: 9, tension: 80, useNativeDriver: false }).start(then);
  }
  function close() {
    setOpen(null);
    settle(0);
  }

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
      onPanResponderGrant: () => {
        start.current = value.current;
      },
      onPanResponderMove: (_, g) => {
        const { swipeLeft: L, swipeRight: R, width: w } = cfg.current;
        const min = L ? -w : 0;
        const max = R ? w : 0;
        x.setValue(Math.max(min, Math.min(max, start.current + g.dx)));
      },
      onPanResponderRelease: () => {
        const { swipeLeft: L, swipeRight: R, width: w } = cfg.current;
        const v = value.current;
        if (L && v < -w * 0.5) {
          // trascinata fino in fondo: l'azione scatta subito
          settle(-w, () => {
            L.onTrigger();
            settle(0);
            setOpen(null);
          });
        } else if (R && v > w * 0.5) {
          settle(w, () => {
            R.onTrigger();
            settle(0);
            setOpen(null);
          });
        } else if (L && v < -REVEAL * 0.45) {
          setOpen('left');
          settle(-REVEAL);
        } else if (R && v > REVEAL * 0.45) {
          setOpen('right');
          settle(REVEAL);
        } else {
          close();
        }
      },
      onPanResponderTerminationRequest: () => false,
    }),
  ).current;

  function trigger(a: SwipeAction) {
    a.onTrigger();
    close();
  }

  return (
    <View style={styles.wrap} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {swipeLeft && (
        <View style={[styles.panel, { backgroundColor: swipeLeft.color, alignItems: 'flex-end' }]}>
          <Pressable accessibilityRole="button" accessibilityLabel={swipeLeft.label} onPress={() => trigger(swipeLeft)} style={styles.action}>
            <Ionicons name={swipeLeft.icon} size={26} color="#FFFFFF" />
            <Text style={styles.actionText}>{swipeLeft.label}</Text>
          </Pressable>
        </View>
      )}
      {swipeRight && (
        <View style={[styles.panel, { backgroundColor: swipeRight.color, alignItems: 'flex-start' }]}>
          <Pressable accessibilityRole="button" accessibilityLabel={swipeRight.label} onPress={() => trigger(swipeRight)} style={styles.action}>
            <Ionicons name={swipeRight.icon} size={26} color="#FFFFFF" />
            <Text style={styles.actionText}>{swipeRight.label}</Text>
          </Pressable>
        </View>
      )}
      <Animated.View {...pan.panHandlers} style={{ transform: [{ translateX: x }] }}>
        {children}
        {open && <Pressable accessibilityLabel="Close" onPress={close} style={StyleSheet.absoluteFill} />}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: r(24), overflow: 'hidden' },
  panel: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, justifyContent: 'center' },
  action: { width: REVEAL, height: '100%', alignItems: 'center', justifyContent: 'center', gap: 2 },
  actionText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
});
