import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { fromApi, isVisible, type EventItem } from '@/data/events';
import { pointsFor, type ChallengeType, type Level } from '@/data/challenges';
import { ApiError, addReaction, getEvents, getMyPhotos, uploadPhoto, type ApiEmoji, type ApiPhoto } from '@/lib/api';
import { POINTS_PER_REACTION, weeklyStreak } from '@/lib/stats';

// Quello che il server non salva (e che serve anche dopo che la foto è stata cancellata dal server, cioè dopo 24 ore).
export type SubmissionMeta = { challenge: string; type: ChallengeType; level: Level };

type Stored = SubmissionMeta & {
  localUri?: string; // copia della mia foto sul telefono
  createdAt: string;
  reactions: number;
  breakdown?: Partial<Record<ApiEmoji, number>>;
};

// La mia foto di un evento: viene dal server finché esiste (24 ore), poi dalla copia sul telefono.
export type MyPhoto = {
  eventId: string;
  uri: string;
  thumb: string;
  createdAt: string;
  reactions: number;
  breakdown?: Partial<Record<ApiEmoji, number>>;
};

type EventsValue = {
  allEvents: EventItem[];
  visibleEvents: EventItem[]; // senza quelli finiti da più di due giorni
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  refresh: () => Promise<void>; // aggiornamento a mano (tirando giù la lista)
  refreshing: boolean;

  points: number; // punti veri: sfide fatte + 5 per ogni reazione ricevuta
  streak: number; // settimane di fila con almeno una sfida
  pointsFor: (eventId: string) => number; // punti guadagnati con la sfida di quell'evento (sfida + reazioni)
  myReaction: (photoId: string) => ApiEmoji | undefined; // la mia reazione a una foto (una sola)
  react: (photoId: string, emoji: ApiEmoji) => void;

  myEvents: EventItem[]; // salvati, in ordine di data
  isOnMyPage: (id: string) => boolean;
  addToMyPage: (id: string) => void;
  removeFromMyPage: (id: string) => void;

  isCompleted: (eventId: string) => boolean; // ho già inviato la foto di questo evento
  attendedEvents: EventItem[]; // gli eventi di cui ho inviato la foto, dal più recente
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
  const [myPhotos, setMyPhotos] = useState<ApiPhoto[]>([]); // quello che il server ha ancora (24 ore)
  const [stored, setStored] = useState<Record<string, Stored>>({}); // quello che resta sul telefono per sempre
  const [reactions, setReactions] = useState<Record<string, ApiEmoji>>({});
  const [refreshing, setRefreshing] = useState(false);
  const busy = useRef(false);

  // 'initial' mostra il caricamento, 'manual' la rotellina del "tira per aggiornare", 'quiet' aggiorna in silenzio.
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

  // Aggiorna gli eventi da soli: ogni minuto, e ogni volta che torni nell'app.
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

  // All'avvio: recupero i dati salvati sul telefono e chiedo gli eventi al server.
  useEffect(() => {
    AsyncStorage.multiGet(['myIds', 'records', 'reactions'])
      .then((pairs) => {
        const get = (k: string) => pairs.find(([key]) => key === k)?.[1];
        try {
          if (get('myIds')) setMyIds(JSON.parse(get('myIds')!));
          if (get('records')) setStored(JSON.parse(get('records')!));
          if (get('reactions')) setReactions(JSON.parse(get('reactions')!));
        } catch {
          // dati rovinati: si riparte da zero
        }
      })
      .catch(() => undefined);
    load('initial');
  }, [load]);

  // Quando il server ha una mia foto, ne tengo sul telefono le reazioni più alte e la data: servono anche dopo le 24 ore.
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
    refreshing,
    points,
    streak,
    pointsFor: eventPoints,
    myReaction: (photoId) => reactions[photoId],
    react: (photoId, emoji) => {
      if (reactions[photoId] === emoji) return; // la stessa reazione non conta una seconda volta
      const next = { ...reactions, [photoId]: emoji };
      setReactions(next);
      AsyncStorage.setItem('reactions', JSON.stringify(next));
      addReaction(photoId, emoji).catch(() => undefined); // il server tiene una sola reazione per persona (da concordare col backend)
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
      const photo = await uploadPhoto(eventId, uri); // se è già stata inviata il server risponde 409
      // Tengo una copia della foto sul telefono: il server la cancella dopo 24 ore, ma io voglio rivederla.
      let localUri = uri;
      try {
        const dir = `${FileSystem.documentDirectory}photos/`;
        await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
        const target = `${dir}${eventId}.jpg`;
        await FileSystem.copyAsync({ from: uri, to: target });
        localUri = target;
      } catch {
        // se la copia non riesce uso la foto originale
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
