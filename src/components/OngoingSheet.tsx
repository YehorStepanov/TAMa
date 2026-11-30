import { AppButton } from '@/components/AppButton';
import { useEvents } from '@/context/EventsContext';
import { colors, r } from '@/theme';
import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

// On app launch: if any saved events are currently happening, remind the user about the earliest one.
export function OngoingSheet() {
  const { allEvents, isOnMyPage, isCompleted, loading } = useEvents();
  const [dismissed, setDismissed] = useState(false);

  const now = Date.now();
  const ongoingList = allEvents
    .filter((e) => isOnMyPage(e.id) && e.startsAt.getTime() <= now && now <= e.endsAt.getTime() && !isCompleted(e.id))
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());

  const ongoing = ongoingList[0];
  const extraCount = ongoingList.length - 1;
  const visible = !!ongoing && !loading && !dismissed;

  function close() {
    setDismissed(true);
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <View style={styles.wrap}>
        <Pressable style={{ flex: 1 }} onPress={close} />
        {ongoing && (
          <View style={styles.sheet}>
            <Text style={styles.badge}>● HAPPENING NOW</Text>
            <Text style={styles.title}>
              {ongoing.emoji} {ongoing.title}
            </Text>
            <Text style={styles.text}>
              {ongoing.place} · until {ongoing.endClock}. Ready for your challenge?
            </Text>
            {extraCount > 0 && (
              <Text style={styles.extra}>
                +{extraCount} {extraCount === 1 ? 'more event' : 'more events'} happening now
              </Text>
            )}
            <AppButton
              label="Take the challenge"
              onPress={() => {
                const id = ongoing.id;
                close();
                router.push({ pathname: '/mission', params: { id } });
              }}
            />
            <AppButton variant="secondary" label="Maybe later" onPress={close} />
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: r(28), borderTopRightRadius: r(28), padding: 20, gap: 12 },
  badge: { fontSize: 13, fontWeight: '700', letterSpacing: 0.8, color: colors.accent },
  title: { fontSize: 26, fontWeight: '700', color: colors.text },
  text: { fontSize: 16, lineHeight: 23, color: colors.muted },
  extra: { fontSize: 14, fontWeight: '600', color: colors.primary },
});