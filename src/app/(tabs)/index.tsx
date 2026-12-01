import { AppButton } from '@/components/AppButton';
import { EventCard } from '@/components/EventCard';
import { FadeInView } from '@/components/FadeInView';
import { MemoryCard } from '@/components/MemoryCard';
import { Screen, useTabSpace } from '@/components/Screen';
import { ServerStatus } from '@/components/ServerStatus';
import { StatChips } from '@/components/StatChips';
import { SwipeRow } from '@/components/SwipeRow';
import { useEvents } from '@/context/EventsContext';
import { photoDeadline, photoStatus } from '@/data/events';
import { longDate, monthName } from '@/lib/format';
import { colors, r, sizes } from '@/theme';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

type Tab = 'events' | 'calendar';
const WEEK = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

// Weeks in a month, starting on Monday. Empty cells are `null`.
function buildMonth(year: number, month: number): (Date | null)[][] {
  const lead = (new Date(year, month, 1).getDay() + 6) % 7;
  const total = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = [...Array(lead).fill(null), ...Array.from({ length: total }, (_, i) => new Date(year, month, i + 1))];
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}

function parseKey(k: string): Date {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m, d);
}

function openEvent(id: string) {
  router.push({ pathname: '/mission', params: { id } });
}
function openMemory(id: string) {
  router.push({ pathname: '/memory', params: { id } });
}

// My events: what you need to do now (today, photos still to be submitted, upcoming events) and the calendar of memories.
export default function MyEventsScreen() {
  const { allEvents, myEvents, attendedEvents, photoFor, isCompleted, removeFromMyPage, loading, error, refresh, refreshing } = useEvents();
  const tabSpace = useTabSpace();
  const [tab, setTab] = useState<Tab>('events');
  const today = new Date();
  const [month, setMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState(key(today));
  const [showCompleted, setShowCompleted] = useState(false);

  const now = Date.now();
  const dayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const dayEnd = dayStart + 24 * 60 * 60 * 1000;
  const noData = allEvents.length === 0 && (loading || error);

  // ---- Events ----
  // Today (including ongoing events, even those spanning multiple days), photos still to be submitted (finished events), and upcoming days.
  const todayList = myEvents.filter((e) => (e.startsAt.getTime() >= dayStart && e.startsAt.getTime() < dayEnd) || (e.startsAt.getTime() <= now && e.endsAt.getTime() >= now));
  const toSend = myEvents.filter((e) => e.endsAt.getTime() < now && !isCompleted(e.id) && photoStatus(e) === 'open' && !todayList.includes(e)).sort((a, b) => b.endsAt.getTime() - a.endsAt.getTime());
  const comingUp = myEvents.filter((e) => e.startsAt.getTime() >= dayEnd);
  const archivedCompleted = attendedEvents.filter((e) => !todayList.some((t) => t.id === e.id));
  const nothing = todayList.length + toSend.length + comingUp.length === 0;
  const removeAction = (id: string) => ({ label: 'Remove', icon: 'trash-outline' as const, color: colors.danger, onTrigger: () => removeFromMyPage(id) });

  // ---- Calendar: only events you attended (photo/video submitted) ----
  const byDay = new Map<string, typeof attendedEvents>();
  attendedEvents.forEach((e) => byDay.set(key(e.startsAt), [...(byDay.get(key(e.startsAt)) ?? []), e]));
  const dayEvents = byDay.get(selected) ?? [];
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>My events</Text>
        <StatChips />
      </View>
      <View style={styles.modes}>
        {(['events', 'calendar'] as Tab[]).map((m) => (
          <Pressable key={m} accessibilityRole="button" accessibilityState={{ selected: tab === m }} onPress={() => setTab(m)} style={[styles.modeBtn, tab === m && styles.modeActive]}>
            <Text style={[styles.modeText, tab === m && styles.modeTextActive]}>{m === 'events' ? 'Events' : 'Calendar'}</Text>
          </Pressable>
        ))}
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: sizes.margin, paddingBottom: tabSpace, gap: sizes.gap }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[colors.primary]} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}>
        {noData ? (
          <ServerStatus variant="list" />
        ) : tab === 'events' ? (
          <>
            {nothing && (
              <View style={styles.empty}>
                <Text style={styles.emptyTitle}>Nothing here yet</Text>
                <Text style={styles.emptyText}>Swipe right on the events you like in Discover and they'll show up here.</Text>
                <View style={{ marginTop: 8 }}>
                  <AppButton label="Find events" onPress={() => router.navigate('/discover')} />
                </View>
              </View>
            )}

            {todayList.length + toSend.length + comingUp.length > 0 && <Text style={styles.tip}>Tip: swipe an event left to remove it.</Text>}

            {todayList.length > 0 && <Text style={styles.label}>TODAY</Text>}
            {todayList.map((e, i) => {
              const live = e.startsAt.getTime() <= now && e.endsAt.getTime() >= now;
              return (
                <FadeInView key={e.id} index={i}>
                  <SwipeRow swipeLeft={removeAction(e.id)}>
                    <EventCard
                      event={e}
                      showDay
                      note={isCompleted(e.id) ? '✓ Done · tap to see' : live ? '● On now · Take the challenge' : undefined}
                      noteTone={isCompleted(e.id) ? 'done' : 'live'}
                      onPress={() => (isCompleted(e.id) ? openMemory(e.id) : openEvent(e.id))}
                    />
                  </SwipeRow>
                </FadeInView>
              );
            })}

            {toSend.length > 0 && <Text style={[styles.label, todayList.length > 0 && { marginTop: 8 }]}>YOU CAN STILL SEND YOUR PHOTO</Text>}
            {toSend.map((e, i) => (
              <FadeInView key={e.id} index={i}>
                <SwipeRow swipeLeft={removeAction(e.id)}>
                  <EventCard event={e} showDay note={`📷 Send by ${photoDeadline(e)}`} noteTone="todo" onPress={() => openEvent(e.id)} />
                </SwipeRow>
              </FadeInView>
            ))}

            {comingUp.length > 0 && <Text style={[styles.label, (todayList.length > 0 || toSend.length > 0) && { marginTop: 8 }]}>COMING UP</Text>}
            {comingUp.map((e, i) => (
              <FadeInView key={e.id} index={i}>
                <SwipeRow swipeLeft={removeAction(e.id)}>
                  <EventCard event={e} showDay onPress={() => openEvent(e.id)} />
                </SwipeRow>
              </FadeInView>
            ))}

            {archivedCompleted.length > 0 && (
              <View style={{ marginTop: 8, gap: sizes.gap }}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setShowCompleted((v) => !v)}
                  style={styles.completedToggle}>
                  <Text style={styles.completedToggleText}>
                    Completed ({archivedCompleted.length})
                  </Text>
                  <Text style={styles.completedToggleText}>{showCompleted ? '▾' : '▸'}</Text>
                </Pressable>

                {showCompleted &&
                  archivedCompleted.map((e, i) => (
                    <FadeInView key={e.id} index={i}>
                      <EventCard
                        event={e}
                        showDay
                        note="✓ Done · tap to see"
                        noteTone="done"
                        onPress={() => openMemory(e.id)}
                      />
                    </FadeInView>
                  ))}
              </View>
            )}
          </>
        ) : (
          <>
            <View style={styles.monthRow}>
              <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => shift(-1)} style={styles.arrow}>
                <Text style={styles.arrowText}>‹</Text>
              </Pressable>
              <Text style={styles.month}>{monthName(month.getFullYear(), month.getMonth())}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Next month" onPress={() => shift(1)} style={styles.arrow}>
                <Text style={styles.arrowText}>›</Text>
              </Pressable>
            </View>
            <View>
              <View style={styles.weekRow}>
                {WEEK.map((d) => (
                  <Text key={d} style={styles.weekday}>
                    {d}
                  </Text>
                ))}
              </View>
              {buildMonth(month.getFullYear(), month.getMonth()).map((week, wi) => (
                <View key={wi} style={styles.weekRow}>
                  {week.map((d, di) => {
                    if (!d) return <View key={di} style={styles.cell} />;
                    const k = key(d);
                    const events = byDay.get(k) ?? [];
                    const thumb = events[0] ? photoFor(events[0].id)?.thumb : undefined;
                    const isToday = k === key(today);
                    const isSel = k === selected;
                    return (
                      <Pressable
                        key={di}
                        accessibilityRole="button"
                        accessibilityLabel={`${longDate(d)}${events.length ? `, ${events.length} events` : ''}`}
                        onPress={() => setSelected(k)}
                        style={[styles.cell, styles.cellBox, events.length > 0 && styles.cellEvents, isToday && styles.cellToday, isSel && styles.cellSelected]}>
                        {thumb ? <Image source={{ uri: thumb }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
                        <Text style={[styles.cellText, thumb ? styles.cellTextOnImage : null]}>{d.getDate()}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>

            <Text style={styles.subtitle}>{longDate(parseKey(selected))}</Text>
            {dayEvents.length === 0 ? (
              <View style={styles.empty}>
                <Text style={styles.emptyText}>{attendedEvents.length === 0 ? "The events you've been to will show up here, with your photo." : 'No events you went to on this day.'}</Text>
              </View>
            ) : (
              dayEvents.map((e) => <MemoryCard key={e.id} event={e} onPress={() => openMemory(e.id)} />)
            )}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: sizes.margin, paddingTop: 12, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 32, fontWeight: '700', color: colors.text },
  modes: { flexDirection: 'row', marginHorizontal: sizes.margin, marginBottom: 12, backgroundColor: 'rgba(255,255,255,0.45)', borderRadius: r(999), padding: 3 },
  modeBtn: { flex: 1, minHeight: 44, borderRadius: r(999), alignItems: 'center', justifyContent: 'center' },
  modeActive: { backgroundColor: colors.surface },
  modeText: { fontSize: 16, fontWeight: '600', color: colors.muted },
  modeTextActive: { color: colors.primary, fontWeight: '700' },
  label: { fontSize: 14, fontWeight: '700', letterSpacing: 0.8, color: colors.muted },
  tip: { fontSize: 14, color: colors.muted, paddingHorizontal: 2, marginBottom: -4 },
  subtitle: { fontSize: 20, fontWeight: '700', color: colors.text, marginTop: 4 },
  empty: { backgroundColor: colors.glass, borderRadius: r(20), borderWidth: 1, borderColor: colors.glassBorder, padding: 18, gap: 4 },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: colors.text },
  emptyText: { fontSize: 17, lineHeight: 24, color: colors.muted },
  completedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.45)',
    borderRadius: r(16),
    paddingHorizontal: 16,
    minHeight: sizes.minTouch,
  },
  completedToggleText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: colors.muted,
  },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  month: { fontSize: 22, fontWeight: '700', color: colors.text },
  arrow: { width: 48, height: 48, borderRadius: r(24), backgroundColor: 'rgba(255,255,255,0.6)', alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontSize: 28, fontWeight: '700', color: colors.text, marginTop: -3 },
  weekRow: { flexDirection: 'row', gap: 5, marginBottom: 5 },
  weekday: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '700', color: colors.muted },
  cell: { flex: 1, aspectRatio: 0.8 },
  cellBox: { borderRadius: r(12), borderWidth: 1.5, borderColor: 'rgba(22,33,44,0.3)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  cellEvents: { backgroundColor: 'rgba(22,33,44,0.25)' },
  cellToday: { borderColor: colors.primary, borderWidth: 2.5 },
  cellSelected: { borderColor: colors.primary, borderWidth: 4 },
  cellText: { fontSize: 17, fontWeight: '700', color: colors.text },
  cellTextOnImage: { color: '#FFFFFF', textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 4 },
});