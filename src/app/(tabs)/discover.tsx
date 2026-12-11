import { EventCard } from '@/components/EventCard';
import { FadeInView } from '@/components/FadeInView';
import { Screen, useTabSpace } from '@/components/Screen';
import { ServerStatus } from '@/components/ServerStatus';
import { SmallButton } from '@/components/SmallButton';
import { StatChips } from '@/components/StatChips';
import { PosterFace, SwipeCard, type SwipeCardHandle } from '@/components/SwipeCard';
import { SwipeRow } from '@/components/SwipeRow';
import { useEvents } from '@/context/EventsContext';
import type { EventItem } from '@/data/events';
import { eventTimeLabel } from '@/lib/format';
import { colors, r, sizes } from '@/theme';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

type Step = { id: string; added: boolean };
type Mode = 'swipe' | 'list';

function openEvent(id: string) {
  router.push({ pathname: '/mission', params: { id } });
}

// Discover: main screen. Browse events as swipeable cards or in a list.
export default function DiscoverScreen() {
  const { visibleEvents, allEvents, loading, error, refresh, refreshing, isCompleted, isOnMyPage, addToMyPage, removeFromMyPage } = useEvents();
  const tabSpace = useTabSpace();
  const [mode, setMode] = useState<Mode>('swipe');
  const [skipped, setSkipped] = useState<string[]>([]);
  const [history, setHistory] = useState<Step[]>([]);
  const cardRef = useRef<SwipeCardHandle>(null);

  // Exclude events where the user has already submitted a photo/video.
  const now = Date.now();
  const UPLOAD_WINDOW_MS = 24 * 60 * 60 * 1000;

  // Exclude completed events and events whose 24h photo upload window has expired.
  const availableEvents = visibleEvents.filter(
    (e) => !isCompleted(e.id) && now <= e.endsAt.getTime() + UPLOAD_WINDOW_MS
  );

  // The deck: events I haven't added, completed, or skipped yet.
  const deck = availableEvents.filter((e) => !isOnMyPage(e.id) && !skipped.includes(e.id));
  const current = deck[0];
  const next = deck[1];
  const headerTitle = mode === 'swipe' && current ? eventTimeLabel(current) : 'Discover';

  function handleSwiped(dir: 'left' | 'right') {
    if (!current) return;
    const added = dir === 'right';
    if (added) addToMyPage(current.id);
    else setSkipped((s) => [...s, current.id]);
    setHistory((h) => [...h, { id: current.id, added }]);
  }

  function undo() {
    const last = history[history.length - 1];
    if (!last) return;
    if (last.added) removeFromMyPage(last.id);
    else setSkipped((s) => s.filter((id) => id !== last.id));
    setHistory((h) => h.slice(0, -1));
  }

  function toggle(e: EventItem) {
    if (isOnMyPage(e.id)) removeFromMyPage(e.id);
    else addToMyPage(e.id);
  }

  const noData = allEvents.length === 0 && (loading || error);

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>{headerTitle}</Text>
        <StatChips />
      </View>
      <View style={styles.modes}>
        {(['swipe', 'list'] as Mode[]).map((m) => (
          <Pressable key={m} accessibilityRole="button" accessibilityState={{ selected: mode === m }} onPress={() => setMode(m)} style={[styles.modeBtn, mode === m && styles.modeActive]}>
            <Text style={[styles.modeText, mode === m && styles.modeTextActive]}>{m === 'swipe' ? 'Swipe' : 'List'}</Text>
          </Pressable>
        ))}
      </View>

      {noData ? (
        <ServerStatus variant="poster" />
      ) : mode === 'swipe' ? (
        <>
          <View style={styles.deck}>
            {current ? (
              <>
                {next && (
                  <View style={styles.behind}>
                    <PosterFace event={next} />
                  </View>
                )}
                <SwipeCard key={current.id} ref={cardRef} event={current} onSwiped={handleSwiped} onPress={() => openEvent(current.id)} />
              </>
            ) : (
              <View style={styles.done}>
                <Text style={{ fontSize: 56 }}>🎉</Text>
                <Text style={styles.doneTitle}>{availableEvents.length === 0 ? 'Nothing here yet' : "You've seen them all!"}</Text>
                <Text style={styles.doneText}>
                  {availableEvents.length === 0
                    ? 'No events right now. Check back soon.'
                    : 'Changed your mind? Tap the ↩ button to bring back the last one, or switch to List to see everything.'}
                </Text>
                {skipped.length > 0 && (
                  <View style={{ width: '100%' }}>
                    <SmallButton label="Show skipped events again" onPress={() => { setSkipped([]); setHistory([]); }} />
                  </View>
                )}
              </View>
            )}
          </View>

          <View style={styles.actions}>
            <View style={{ flex: 1 }}>
              <ActionPill label="✕  Skip" disabled={!current} onPress={() => cardRef.current?.swipe('left')} />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Undo"
              disabled={history.length === 0}
              onPress={undo}
              style={[styles.undo, history.length === 0 && { opacity: 0.4 }]}>
              <Text style={styles.undoText}>↩</Text>
            </Pressable>
            <View style={{ flex: 1 }}>
              <ActionPill label="♥  Add" filled disabled={!current} onPress={() => cardRef.current?.swipe('right')} />
            </View>
          </View>
        </>
      ) : (
        <FlatList
          data={availableEvents}
          keyExtractor={(e) => e.id}
          contentContainerStyle={{ gap: sizes.gap, padding: sizes.margin, paddingTop: 12, paddingBottom: tabSpace }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[colors.primary]} tintColor={colors.primary} />}
          ListEmptyComponent={<Text style={styles.empty}>No events yet. Check back soon!</Text>}
          renderItem={({ item, index }) => {
            const added = isOnMyPage(item.id);
            return (
              <FadeInView index={index}>
                <SwipeRow
                  swipeLeft={added ? { label: 'Remove', icon: 'trash-outline', color: colors.danger, onTrigger: () => toggle(item) } : undefined}
                  swipeRight={!added ? { label: 'Add', icon: 'add-circle-outline', color: colors.primary, onTrigger: () => toggle(item) } : undefined}>
                  <EventCard
                    event={item}
                    showDay
                    note={added ? '✓ In your events' : skipped.includes(item.id) ? 'Skipped' : eventTimeLabel(item)}
                    noteTone={added ? 'done' : 'info'}
                    onPress={() => openEvent(item.id)}
                  />
                </SwipeRow>
              </FadeInView>
            );
          }}
        />
      )}
    </Screen>
  );
}

function ActionPill({ label, filled = false, disabled = false, onPress }: { label: string; filled?: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={[styles.pill, filled ? styles.pillFilled : styles.pillOutline, disabled && { opacity: 0.4 }]}>
      <Text style={[styles.pillText, { color: filled ? colors.onPrimary : colors.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: sizes.margin, paddingTop: 12, minHeight: sizes.minTouch + 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  place: { fontSize: 16, fontWeight: '600', color: colors.muted },
  title: { fontSize: 32, fontWeight: '700', color: colors.text },
  modes: { flexDirection: 'row', marginHorizontal: sizes.margin, marginBottom: 12, backgroundColor: 'rgba(255,255,255,0.45)', borderRadius: r(999), padding: 3 },
  modeBtn: { flex: 1, minHeight: 44, borderRadius: r(999), alignItems: 'center', justifyContent: 'center' },
  modeActive: { backgroundColor: colors.surface },
  modeText: { fontSize: 16, fontWeight: '600', color: colors.muted },
  modeTextActive: { color: colors.primary, fontWeight: '700' },
  deck: { flex: 1, marginHorizontal: sizes.margin, marginBottom: 6 },
  behind: { position: 'absolute', top: 10, left: 14, right: 14, bottom: -6, borderRadius: r(28), overflow: 'hidden', backgroundColor: colors.tint, opacity: 0.85 },
  done: { flex: 1, backgroundColor: colors.glass, borderRadius: r(28), borderWidth: 1, borderColor: colors.glassBorder, padding: 24, alignItems: 'center', justifyContent: 'center', gap: 10 },
  doneTitle: { fontSize: 22, fontWeight: '700', color: colors.text },
  doneText: { fontSize: 16, lineHeight: 23, color: colors.muted, textAlign: 'center', marginBottom: 8 },
  info: { paddingHorizontal: sizes.margin, paddingTop: 2 },
  eventTitle: { fontSize: 26, fontWeight: '700', color: colors.text },
  keywords: { fontSize: 16, color: colors.muted, marginTop: 2 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: sizes.margin, paddingTop: 10, paddingBottom: 4 },
  pill: { height: sizes.buttonPrimary, borderRadius: r(999), alignItems: 'center', justifyContent: 'center' },
  pillFilled: { backgroundColor: colors.primary },
  pillOutline: { borderWidth: 1.5, borderColor: colors.glassBorder, backgroundColor: 'rgba(255,255,255,0.5)' },
  pillText: { fontSize: 16, fontWeight: '700' },
  undo: { width: 52, height: 52, borderRadius: r(26), borderWidth: 1.5, borderColor: colors.glassBorder, backgroundColor: 'rgba(255,255,255,0.5)', alignItems: 'center', justifyContent: 'center' },
  undoText: { fontSize: 22, color: colors.muted },
  empty: { fontSize: 16, color: colors.muted, textAlign: 'center', padding: 32, lineHeight: 23 },
});