import { pointsFor, type ChallengeType, type Level } from '@/data/challenges';
import { fromApi, isVisible, type EventItem } from '@/data/events';
import { ApiError, addReaction, getEvents, getMyPhotos, uploadPhoto, type ApiEmoji, type ApiPhoto } from '@/lib/api';
import { POINTS_PER_REACTION, weeklyStreak } from '@/lib/stats';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

// Data the server doesn't store (and that is still needed after the photo is deleted from the server, i.e., after 24 hours).
export type SubmissionMeta = { challenge: string; type: ChallengeType; level: Level; kind?: 'image' | 'video'; };

type Stored = SubmissionMeta & {
  localUri?: string; // Local copy of my photo on the phone
  createdAt: string;
  reactions: number;
  breakdown?: Partial<Record<ApiEmoji, number>>;
};

// My photo for an event: comes from the server while it exists (24 hours), then from the local copy on the phone.
export type MyPhoto = {
  eventId: string;
  uri: string;
  thumb: string;
  kind?: 'image' | 'video';
  createdAt: string;
  reactions: number;
  breakdown?: Partial<Record<ApiEmoji, number>>;
};

type EventsValue = {
  allEvents: EventItem[];
  visibleEvents: EventItem[]; // excluding those that ended more than 24 hours ago
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  refresh: () => Promise<void>; // manual reload (pull-to-refresh)
  refreshMyPhotos: () => Promise<void>;
  refreshing: boolean;

  points: number; // points: completed challenges + 5 for each reaction received
  streak: number; // weeks in a row with at least one challenge
  pointsFor: (eventId: string) => number; // points earned with the challenge for that event (challenge + reactions)
  myReaction: (photoId: string) => ApiEmoji | undefined; // my reaction to a photo (only one)
  react: (photoId: string, emoji: ApiEmoji) => void;

  myEvents: EventItem[]; // saved events, sorted by date
  isOnMyPage: (id: string) => boolean;
  addToMyPage: (id: string) => void;
  removeFromMyPage: (id: string) => void;

  isCompleted: (eventId: string) => boolean; // I have already submitted the photo for this event
  attendedEvents: EventItem[]; // the events for which I have submitted a photo, most recent first
  photoFor: (eventId: string) => MyPhoto | undefined;
  metaFor: (eventId: string) => SubmissionMeta | undefined;
  submitPhoto: (eventId: string, uri: string, meta: SubmissionMeta) => Promise<void>;
};

const EventsContext = createContext<EventsValue | null>(null);

export function EventsProvider({ children }: { children: ReactNode }) {
  const [allEvents, setAllEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [myIds, setMyIds] = useState<string[]>([]);
  const [myPhotos, setMyPhotos] = useState<ApiPhoto[]>([]); // what the server has still (24 hours)
  const [stored, setStored] = useState<Record<string, Stored>>({}); // what remains on the phone
  const [reactions, setReactions] = useState<Record<string, ApiEmoji>>({});
  const [refreshing, setRefreshing] = useState(false);
  const busy = useRef(false);

  // 'initial' shows the loading state, 'manual' shows the pull-to-refresh spinner, 'quiet' updates silently.
  const load = useCallback(async (mode: 'initial' | 'manual' | 'quiet') => {
    if (busy.current) return;
    busy.current = true;
    if (mode === 'initial') {
      setLoading(true);
      setError(null);
    }
    if (mode === 'manual') setRefreshing(true);
    try {
      const [events, photos] = await Promise.all([getEvents(), getMyPhotos()]);
      setAllEvents(events.map(fromApi));
      setMyPhotos(photos);
      setError(null);
    } catch (e) {
      if (mode !== 'quiet') setError(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');
    } finally {
      busy.current = false;
      if (mode === 'initial') setLoading(false);
      if (mode === 'manual') setRefreshing(false);
    }
  }, []);
  const reload = useCallback(() => load('initial'), [load]);
  const refresh = useCallback(() => load('manual'), [load]);
  const refreshMyPhotos = useCallback(async () => {
    try {
      const photos = await getMyPhotos();
      setMyPhotos(photos);
    } catch {
      // silent background refresh
    }
  }, []);

  // Auto-refresh events: every minute, and whenever returning to the app.
  useEffect(() => {
    const timer = setInterval(() => load('quiet'), 60000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') load('quiet');
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [load]);

  // On startup: load saved data from the phone and fetch events from the server.
  useEffect(() => {
    AsyncStorage.multiGet(['myIds', 'records', 'reactions'])
      .then((pairs) => {
        const get = (k: string) => pairs.find(([key]) => key === k)?.[1];
        try {
          if (get('myIds')) setMyIds(JSON.parse(get('myIds')!));
          if (get('records')) setStored(JSON.parse(get('records')!));
          if (get('reactions')) setReactions(JSON.parse(get('reactions')!));
        } catch {
          // corrupted data: start from scratch
        }
      })
      .catch(() => undefined);
    load('initial');
  }, [load]);

  // When the server has one of my photos, save its peak reactions and timestamp locally: needed even after 24 hours.
  useEffect(() => {
    if (myPhotos.length === 0) return;
    setStored((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const p of myPhotos) {
        const old = prev[p.event_id];
        const count = Math.max(p.reactions_count ?? 0, old?.reactions ?? 0);
        if (!old || old.reactions !== count || old.createdAt !== p.created_at || (p.reactions && !old.breakdown)) {
          next[p.event_id] = {
            challenge: old?.challenge ?? '',
            type: old?.type ?? 'solo',
            level: old?.level ?? 'medium',
            localUri: old?.localUri,
            createdAt: p.created_at,
            reactions: count,
            breakdown: p.reactions ?? old?.breakdown,
          };
          changed = true;
        }
      }
      if (changed) AsyncStorage.setItem('records', JSON.stringify(next));
      return changed ? next : prev;
    });
  }, [myPhotos]);

  function saveIds(next: string[]) {
    setMyIds(next);
    AsyncStorage.setItem('myIds', JSON.stringify(next));
  }

  const completedIds = Array.from(new Set([...Object.keys(stored), ...myPhotos.map((p) => p.event_id)]));

  const photoFor = (id: string): MyPhoto | undefined => {
    const server = myPhotos.find((p) => p.event_id === id);
    const local = stored[id];
    if (!server && !local) return undefined;
    return {
      eventId: id,
      uri: server?.image_url ?? local?.localUri ?? '',
      thumb: server?.thumb_url ?? local?.localUri ?? '',
      kind: local?.kind,
      createdAt: server?.created_at ?? local?.createdAt ?? '',
      reactions: Math.max(server?.reactions_count ?? 0, local?.reactions ?? 0),
      breakdown: server?.reactions ?? local?.breakdown,
    };
  };
  const levelOf = (id: string): Level => stored[id]?.level ?? 'medium'; // se non è nota (per esempio dopo una reinstallazione) conto 50
  const eventPoints = (id: string) => pointsFor(levelOf(id)) + POINTS_PER_REACTION * (photoFor(id)?.reactions ?? 0);
  const points = completedIds.reduce((n, id) => n + eventPoints(id), 0);
  const streak = weeklyStreak(completedIds.map((id) => photoFor(id)?.createdAt).filter((d): d is string => !!d).map((d) => new Date(d)));

  const value: EventsValue = {
    allEvents,
    visibleEvents: allEvents.filter((e) => isVisible(e)),
    loading,
    error,
    reload,
    refresh,
    refreshMyPhotos,
    refreshing,
    points,
    streak,
    pointsFor: eventPoints,
    myReaction: (photoId) => reactions[photoId],
    react: (photoId, emoji) => {
      if (reactions[photoId] === emoji) return; // the same reaction doesn't count twice
      const next = { ...reactions, [photoId]: emoji };
      setReactions(next);
      AsyncStorage.setItem('reactions', JSON.stringify(next));
      addReaction(photoId, emoji).catch(() => undefined); // the server keeps only one reaction per person 
    },
    myEvents: allEvents.filter((e) => myIds.includes(e.id) && isVisible(e)).sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime()),
    isOnMyPage: (id) => myIds.includes(id),
    addToMyPage: (id) => saveIds(myIds.includes(id) ? myIds : [...myIds, id]),
    removeFromMyPage: (id) => saveIds(myIds.filter((x) => x !== id)),
    isCompleted: (id) => completedIds.includes(id),
    attendedEvents: allEvents.filter((e) => completedIds.includes(e.id)).sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime()),
    photoFor,
    metaFor: (id) => (stored[id]?.challenge ? { challenge: stored[id].challenge, type: stored[id].type, level: stored[id].level } : undefined),
    submitPhoto: async (eventId, uri, m) => {
      const photo = await uploadPhoto(eventId, uri, m.kind); // if it has already been submitted, the server responds with 409
      // I keep a copy of the photo on the phone: the server deletes it after 24 hours, but I want to see it later.
      let localUri = uri;
      try {
        const dir = `${FileSystem.documentDirectory}photos/`;
        await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
        const ext = m.kind === 'video' ? 'mp4' : 'jpg';
        const target = `${dir}${eventId}.${ext}`;
        await FileSystem.copyAsync({ from: uri, to: target });
        localUri = target;
      } catch {
        // if the copy fails, use the original photo
      }
      const next = { ...stored, [eventId]: { ...m, localUri, createdAt: photo.created_at, reactions: 0 } };
      setStored(next);
      setMyPhotos((p) => [photo, ...p]);
      AsyncStorage.setItem('records', JSON.stringify(next));
    },
  };

  return <EventsContext.Provider value={value}>{children}</EventsContext.Provider>;
}

export function useEvents(): EventsValue {
  const ctx = useContext(EventsContext);
  if (!ctx) throw new Error('useEvents must be used inside EventsProvider');
  return ctx;
}
