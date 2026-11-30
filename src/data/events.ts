import type { Challenge, ChallengeType, Level } from '@/data/challenges';
import type { ApiEvent } from '@/lib/api';
import { clock, dayLabel, eventTime, shortDate } from '@/lib/format';

type ApiChallenge = {
  text: string;
  type: ChallengeType;
  difficulty?: Level;
  level?: Level;
  media?: 'photo' | 'video' | 'any';
};

export type EventItem = {
  id: string;
  title: string;
  emoji: string;
  description: string;
  category: string; // il tag (type of the event)
  coverUrl: string | null;
  day: string; // 'Today', 'Tomorrow', 'Sat 29/11'
  time: string; // '7–9 PM' (or, if spanning multiple days, '11 AM → Sat 28/11, 10 PM')
  startClock: string; // '7 PM'
  endClock: string; // '9 PM'
  startsAt: Date;
  endsAt: Date;
  photoWindowHours: number; // hours after the event ends during which photos can still be submitted: 24
  place: string;
  address: string; // used to open Google Maps
  lat: number;
  lng: number;
  challenges: Challenge[];
};

function parseChallenges(raw: unknown): Challenge[] {
  let list: unknown = raw;
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];

  return list
    .filter((c): c is ApiChallenge => Boolean(c && typeof c === 'object' && typeof (c as ApiChallenge).text === 'string'))
    .map((c) => ({
      text: c.text,
      type: c.type === 'group' ? 'group' : 'solo',
      level: c.difficulty ?? c.level ?? 'medium',
      media: c.media ?? 'any',
      custom: true,
    }));
}

// Transforms a server event into the format used by the app.
export function fromApi(e: ApiEvent): EventItem {
  const startsAt = new Date(e.starts_at);
  const endsAt = new Date(e.ends_at);
  const rawChallenges = (e as ApiEvent & { challenges?: unknown }).challenges;

  return {
    id: e._id,
    title: e.title,
    emoji: e.emoji || e.tag_id?.emoji || '🎉',
    description: e.description ?? '',
    category: e.tag_id?.name ?? 'Event',
    coverUrl: e.cover_image_url || null,
    day: dayLabel(startsAt),
    time: eventTime(startsAt, endsAt),
    startClock: clock(startsAt),
    endClock: clock(endsAt),
    startsAt,
    endsAt,
    photoWindowHours: e.photo_window_hours && e.photo_window_hours > 0 ? e.photo_window_hours : 24,
    place: e.place_name,
    address: e.address,
    lat: e.lat,
    lng: e.lng,
    challenges: parseChallenges(rawChallenges),
  };
}

const HOUR = 60 * 60 * 1000;

// An event remains visible for at least 24 hours after it ends (even the ones from yesterday),
// or longer if its photo window is extended (for example, a multi-day trip).
export function isVisible(e: EventItem, now = Date.now()): boolean {
  const keep = Math.max(48, e.photoWindowHours) * HOUR;
  return e.endsAt.getTime() > now - keep;
}

export type PhotoStatus = 'upcoming' | 'open' | 'closed';

// 'upcoming' = not yet started, 'open' = photo can be submitted, 'closed' = too late.
// Photos can be submitted from the start of the event until `photoWindowHours` after the end (usually 24 hours).
export function photoStatus(e: EventItem, now = Date.now()): PhotoStatus {
  if (now < e.startsAt.getTime()) return 'upcoming';
  if (now > e.endsAt.getTime() + e.photoWindowHours * HOUR) return 'closed';
  return 'open';
}

// "24 hours", "3 days"...
export function windowText(hours: number): string {
  return hours % 24 === 0 && hours > 24 ? `${hours / 24} days` : `${hours} hours`;
}

// Deadline for submitting a photo, e.g. "Fri 27/11, 10 PM".
export function photoDeadline(e: EventItem): string {
  const d = new Date(e.endsAt.getTime() + e.photoWindowHours * HOUR);
  return `${shortDate(d)}, ${clock(d)}`;
}