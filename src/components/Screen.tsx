import { colors } from '@/theme';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

// App-wide gradient background.
export function Screen({ children, edges = ['top'], style }: { children: ReactNode; edges?: Edge[]; tabs?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={styles.root}>
      <LinearGradient colors={colors.gradient} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
      <SafeAreaView edges={edges} style={[styles.root, style]}>
        {children}
      </SafeAreaView>
    </View>
  );
}

// Bottom spacing to leave at the end of scrollable lists.
export function useTabSpace(): number {
  return 16;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
});
