export type MediaItem = {
  slug: string;
  title: string;
  date: string;
  thumbnail: string;
  href: string;
};

export type SpecialItem = {
  title: string;
  year: string;
  href?: string;
};

// Add optional media entries to the demo here.
export const WATCH_NOW_ITEMS: readonly MediaItem[] = [];
export const PAST_SPECIALS: readonly SpecialItem[] = [];
export const PRESS_PLAY_ITEMS: readonly MediaItem[] = [];

export const MEDIA_COUNT = WATCH_NOW_ITEMS.length + PAST_SPECIALS.length + PRESS_PLAY_ITEMS.length;
