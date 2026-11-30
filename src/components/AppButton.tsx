import { colors, r, sizes } from '@/theme';
import { useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text } from 'react-native';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
};

// Pill-shaped buttons: primary = 56 px (main action), secondary = 48 px (secondary action).
export function AppButton({ label, onPress, variant = 'primary', disabled = false }: Props) {
  const primary = variant === 'primary';
  // When pressed, the button slightly shrinks.
  const scale = useRef(new Animated.Value(1)).current;
  const press = (to: number) => Animated.timing(scale, { toValue: to, duration: 90, useNativeDriver: true }).start();
  return (
    <Animated.View style={{ width: '100%', opacity: disabled ? 0.4 : 1, transform: [{ scale }] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled}
        onPress={onPress}
        onPressIn={() => press(0.97)}
        onPressOut={() => press(1)}
        style={[styles.base, primary ? styles.primary : styles.secondary]}>
        <Text style={[styles.text, primary ? styles.textPrimary : styles.textSecondary]}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', width: '100%', borderRadius: r(999) },
  primary: { height: sizes.buttonPrimary, backgroundColor: colors.primary },
  secondary: { height: sizes.buttonSecondary, backgroundColor: 'rgba(255,255,255,0.5)', borderWidth: 1.5, borderColor: colors.glassBorder },
  text: { fontSize: 16 },
  textPrimary: { color: colors.onPrimary, fontWeight: '700' },
  textSecondary: { color: colors.text, fontWeight: '600' },
});
