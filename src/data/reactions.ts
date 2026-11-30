import type { ApiEmoji } from '@/lib/api';

// The five reactions: the emoji displayed in the app and the name that the server expects.
export const REACTIONS: { emoji: string; api: ApiEmoji }[] = [
  { emoji: '🔥', api: 'Fire' },
  { emoji: '😂', api: 'Laughing' },
  { emoji: '❤️', api: 'Heart' },
  { emoji: '😮', api: 'Surprised' },
  { emoji: '🎉', api: 'Party_Popper' },
];
