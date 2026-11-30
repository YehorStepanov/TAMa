import { openDirections } from '@/lib/maps';
import { colors } from '@/theme';
import { Pressable, StyleSheet, Text } from 'react-native';

// Tapping the address opens directions directly in Google Maps.
export function AddressLink({ address, label }: { address: string; label?: string }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Open ${address} in Google Maps`}
      hitSlop={{ top: 6, bottom: 6 }}
      onPress={() => openDirections(address)}
      style={styles.row}>
      <Text style={styles.text}>📍 {label ?? address}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: 10, alignSelf: 'flex-start' },
  text: { fontSize: 15, fontWeight: '700', color: colors.primary, textDecorationLine: 'underline' },
});
