import { DEFAULT_FEEDS } from '@/data/feeds';
import { CustomFeedOverrides, FeedItem, SavedRation } from '@/types/ration';

const KEYS = {
  customFeeds: 'rasyonpro_custom_feeds_v1',
  feedOverrides: 'rasyonpro_feed_overrides_v1',
  savedRations: 'rasyonpro_saved_rations_v1',
};

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function loadCustomFeeds(): FeedItem[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(KEYS.customFeeds);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomFeeds(feeds: FeedItem[]): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(KEYS.customFeeds, JSON.stringify(feeds));
  } catch {
    // ignore storage quota errors
  }
}

export function loadFeedOverrides(): CustomFeedOverrides {
  if (!canUseStorage()) return {};
  try {
    const raw = window.localStorage.getItem(KEYS.feedOverrides);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveFeedOverrides(overrides: CustomFeedOverrides): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(KEYS.feedOverrides, JSON.stringify(overrides));
  } catch {
    // ignore
  }
}

export function getMergedFeeds(): FeedItem[] {
  const overrides = loadFeedOverrides();
  const custom = loadCustomFeeds();
  const baseMerged = DEFAULT_FEEDS.map((f) =>
    overrides[f.id] ? { ...f, ...overrides[f.id], id: f.id } : f
  );
  return [...baseMerged, ...custom];
}

export function loadSavedRations(): SavedRation[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(KEYS.savedRations);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRationsList(list: SavedRation[]): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(KEYS.savedRations, JSON.stringify(list));
  } catch {
    // ignore
  }
}
