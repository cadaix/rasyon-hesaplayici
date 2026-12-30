import { BASELINE_PRICE_DATE, DEFAULT_FEEDS } from '@/data/feeds';
import {
  CustomFeedOverrides,
  FeedItem,
  LivePricesResponse,
  SavedRation,
} from '@/types/ration';

const KEYS = {
  customFeeds: 'rasyonpro_custom_feeds_v1',
  feedOverrides: 'rasyonpro_feed_overrides_v1',
  marketPrices: 'rasyonpro_market_prices_v1',
  savedRations: 'rasyonpro_saved_rations_v1',
};

export const MARKET_PRICE_TTL_MS = 6 * 60 * 60 * 1000; // 6 saat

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

export function loadMarketPrices(): LivePricesResponse | null {
  if (!canUseStorage()) return null;
  try {
    const raw = window.localStorage.getItem(KEYS.marketPrices);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LivePricesResponse;
    if (!parsed || typeof parsed !== 'object' || !parsed.quotes) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveMarketPrices(data: LivePricesResponse): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(KEYS.marketPrices, JSON.stringify(data));
  } catch {
    // ignore
  }
}

export function isMarketCacheFresh(cache: LivePricesResponse | null): boolean {
  if (!cache?.fetchedAt) return false;
  const ts = Date.parse(cache.fetchedAt);
  if (!Number.isFinite(ts)) return false;
  return Date.now() - ts < MARKET_PRICE_TTL_MS;
}

export function getCustomPriceOverrideCount(): number {
  const overrides = loadFeedOverrides();
  let count = 0;
  for (const val of Object.values(overrides)) {
    if (val && typeof val.pricePerKgAsFed === 'number') count++;
  }
  return count;
}

export function clearFeedPriceOverride(feedId: string): void {
  const overrides = loadFeedOverrides();
  if (!overrides[feedId]) return;
  const copy = { ...overrides[feedId] };
  delete copy.pricePerKgAsFed;
  delete copy.priceOrigin;
  delete copy.priceSource;
  delete copy.priceUpdatedAt;
  if (Object.keys(copy).length === 0) {
    delete overrides[feedId];
  } else {
    overrides[feedId] = copy;
  }
  saveFeedOverrides(overrides);
}

export function clearAllPriceOverrides(): void {
  const overrides = loadFeedOverrides();
  const next: CustomFeedOverrides = {};
  for (const [feedId, val] of Object.entries(overrides)) {
    const copy = { ...val };
    delete copy.pricePerKgAsFed;
    delete copy.priceOrigin;
    delete copy.priceSource;
    delete copy.priceUpdatedAt;
    if (Object.keys(copy).length > 0) {
      next[feedId] = copy;
    }
  }
  saveFeedOverrides(next);
}

/**
 * Birleştirme önceliği:
 * 1) DEFAULT_FEEDS (Aralık 2026 baz referans)
 * 2) marketPrices önbelleği (internetten çekilen canlı fiyatlar)
 * 3) feedOverrides (kullanıcının elle değiştirdiği fiyat/analiz değerleri)
 * 4) customFeeds (kullanıcının eklediği özel yemler)
 */
export function getMergedFeeds(): FeedItem[] {
  const market = loadMarketPrices();
  const overrides = loadFeedOverrides();
  const custom = loadCustomFeeds();

  const baseMerged = DEFAULT_FEEDS.map((f) => {
    let item: FeedItem = {
      ...f,
      priceOrigin: f.priceOrigin ?? 'reference',
      priceSource: f.priceSource ?? 'Piyasa Ref.',
      priceUpdatedAt: f.priceUpdatedAt ?? BASELINE_PRICE_DATE,
    };

    const quote = market?.quotes?.[f.id];
    if (quote && typeof quote.pricePerKgAsFed === 'number') {
      item = {
        ...item,
        pricePerKgAsFed: quote.pricePerKgAsFed,
        priceOrigin: quote.origin,
        priceSource: quote.source,
        priceUpdatedAt: quote.updatedAt,
      };
    }

    const userOv = overrides[f.id];
    if (userOv) {
      const hasCustomPrice = typeof userOv.pricePerKgAsFed === 'number';
      item = {
        ...item,
        ...userOv,
        id: f.id,
        ...(hasCustomPrice
          ? {
              priceOrigin: 'custom' as const,
              priceSource: 'Özel (Siz)',
              priceUpdatedAt: userOv.priceUpdatedAt ?? item.priceUpdatedAt,
            }
          : {}),
      };
    }

    return item;
  });

  const normalizedCustom = custom.map((c) => ({
    ...c,
    priceOrigin: c.priceOrigin ?? ('custom' as const),
    priceSource: c.priceSource ?? 'Özel Yem',
  }));

  return [...baseMerged, ...normalizedCustom];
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
