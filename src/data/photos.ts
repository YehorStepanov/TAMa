import type { ApiPhoto } from '@/lib/api';

// A photo from another participant, ready to be displayed.
export type Instant = {
  key: string; // photo ID on the server (used for reactions)
  full: string; // full-size image
  thumb: string; // square thumbnail
};

export function fromApiPhoto(p: ApiPhoto): Instant {
  return { key: p._id, full: p.image_url, thumb: p.thumb_url };
}
