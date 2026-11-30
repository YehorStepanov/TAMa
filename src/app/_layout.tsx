import { OngoingSheet } from '@/components/OngoingSheet';
import { EventsProvider } from '@/context/EventsContext';
import { colors } from '@/theme';
import { Stack } from 'expo-router';
import type { ComponentType } from 'react';
import { View } from 'react-native';

// If this native module is missing for any reason, let the app boot anyway (just without hiding Android's navigation bar).
let HideNavigationBar: ComponentType<{ hidden?: boolean }> | null = null;
try {
  HideNavigationBar = require('expo-navigation-bar').NavigationBar;
} catch {
  HideNavigationBar = null;
}

export default function RootLayout() {
  return (
    <EventsProvider>
      {/* Android: hide the bottom system nav bar; swiping up from the bottom edge brings it back. */}
      {HideNavigationBar ? <HideNavigationBar hidden /> : null}
      <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="mission" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="memory" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="instants" options={{ animation: 'fade_from_bottom' }} />
        <Stack.Screen name="photo-proof" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="reward" options={{ gestureEnabled: false, animation: 'fade_from_bottom' }} />
      </Stack>
      <OngoingSheet />
      </View>
    </EventsProvider>
  );
}
