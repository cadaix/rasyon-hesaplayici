import { NextResponse } from 'next/server';
import { BASELINE_PRICE_DATE, DEFAULT_FEEDS } from '@/data/feeds';
import { LivePriceQuote, LivePricesResponse } from '@/types/ration';

const USER_AGENT =
  'Mozilla/5.0 (compatible; RasyonPro/1.0; +https://github.com/cadaix/rasyon-hesaplayici)';

function todayTr(): string {
  try {
    return new Intl.DateTimeFormat('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: 'Europe/Istanbul',
    }).format(new Date());
  } catch {
    return BASELINE_PRICE_DATE;
  }
}

function parseTrNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned) return null;
  let normalized = cleaned;
  if (cleaned.includes('.') && cleaned.includes(',')) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (cleaned.includes(',')) {
    normalized = cleaned.replace(',', '.');
  }
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

function validPrice(val: number | null, min: number, max: number): number | null {
  if (val === null || !Number.isFinite(val)) return null;
  if (val < min || val > max) return null;
  return Number(val.toFixed(2));
}

function stripTags(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#?\w+;/g, ' ')
    .replace(/\s+/g, ' ');
}

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(6500),
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'text/html,application/xhtml+xml',
      'Accept-Language': 'tr-TR,tr;q=0.9,en;q=0.6',
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${url}`);
  }
  return await res.text();
}

export async function GET() {
  const today = todayTr();
  const quotes: Record<string, LivePriceQuote> = {};
  for (const feed of DEFAULT_FEEDS) {
    quotes[feed.id] = {
      feedId: feed.id,
      pricePerKgAsFed: feed.pricePerKgAsFed,
      source: feed.priceSource ?? 'Aralık 2026 Piyasa Ref.',
      updatedAt: feed.priceUpdatedAt ?? BASELINE_PRICE_DATE,
      origin: 'reference',
    };
  }

  const sourcesChecked: string[] = [
    'TÜRİB ELÜS',
    'Bor Şeker',
    'Adana Ticaret Borsası',
    'Samsun Ticaret Borsası',
    'Fon.org.tr Emtia',
  ];

  const [turibRes, borRes, adanaRes, samsunSamanRes, samsunAtkRes, soyaRes] =
    await Promise.allSettled([
      fetchText('https://www.turib.com.tr/arpa-fiyatlari/'),
      fetchText('https://www.borseker.com/fiyat-listesi'),
      fetchText('https://adanatb.org.tr/'),
      fetchText('https://www.samsuntb.org.tr/piyasa-verileri/saman-bugday-1013/'),
      fetchText('https://www.samsuntb.org.tr/piyasa-verileri/aycicek-kuspesi-2036/'),
      fetchText('https://fon.org.tr/emtia/SOYAKUSPESI'),
    ]);

  const setLive = (feedId: string, price: number | null, source: string) => {
    if (price === null) return;
    quotes[feedId] = {
      feedId,
      pricePerKgAsFed: price,
      source,
      updatedAt: today,
      origin: 'live',
    };
  };

  // 1. TÜRİB: Buğday Ekmeklik, Mısır, Arpa (₺/kg)
  if (turibRes.status === 'fulfilled') {
    const text = stripTags(turibRes.value);
    const wheatMatch = text.match(/Buğday\s+Ekmeklik\s+(\d{1,2}[.,]\d{1,2})/i);
    const cornMatch = text.match(/Buğday\s+Makarnalık[\s\S]{0,80}?Mısır\s+(\d{1,2}[.,]\d{1,2})/i);
    const barleyMatch = text.match(/Mısır[\s\S]{0,60}?Arpa\s+(\d{1,2}[.,]\d{1,2})/i);

    setLive('bugday', wheatMatch ? validPrice(parseTrNumber(wheatMatch[1]), 5, 80) : null, 'TÜRİB ELÜS');
    setLive('misir', cornMatch ? validPrice(parseTrNumber(cornMatch[1]), 5, 80) : null, 'TÜRİB ELÜS');
    setLive('arpa', barleyMatch ? validPrice(parseTrNumber(barleyMatch[1]), 5, 80) : null, 'TÜRİB ELÜS');
  }

  // 2. Bor Şeker: Melas ve Yaş Şeker Pancarı Posası (ton -> ₺/kg)
  if (borRes.status === 'fulfilled') {
    const text = stripTags(borRes.value);
    const melasMatch = text.match(/Şeker\s+Pancarı\s+Melası\s+([\d.]+,\d{2})\s*TL/i);
    if (melasMatch) {
      const ton = parseTrNumber(melasMatch[1]);
      setLive('melas', ton !== null ? validPrice(ton / 1000, 3, 45) : null, 'Bor Şeker');
    }

    const pulpPackMatch = text.match(
      /Şeker\s+Pancarı\s+Posası\s*\(\s*40\s*Kg[^)]*\)\s+([\d.]+,\d{2})\s*TL/i
    );
    const pulpBulkMatch = text.match(
      /Şeker\s+Pancarı\s+Posası\s*\(\s*Dökme[^)]*\)\s+([\d.]+,\d{2})\s*TL/i
    );
    if (pulpPackMatch) {
      const ton = parseTrNumber(pulpPackMatch[1]);
      setLive('pancar_posasi', ton !== null ? validPrice(ton / 1000, 0.5, 10) : null, 'Bor Şeker');
    } else if (pulpBulkMatch) {
      const ton = parseTrNumber(pulpBulkMatch[1]);
      setLive('pancar_posasi', ton !== null ? validPrice(ton / 1000, 0.5, 10) : null, 'Bor Şeker');
    }
  }

  // 3. Adana Ticaret Borsası: Çiğit (en düşük - en yüksek ortalaması, ₺/kg)
  if (adanaRes.status === 'fulfilled') {
    const text = stripTags(adanaRes.value);
    const cigitMatch = text.match(/Çiğit\s*\([^)]*\)\s+(\d{1,2}[.,]\d{1,3})\s+(\d{1,2}[.,]\d{1,3})/i);
    if (cigitMatch) {
      const low = parseTrNumber(cigitMatch[1]);
      const high = parseTrNumber(cigitMatch[2]);
      if (low !== null && high !== null) {
        setLive('pamuk_tohumu', validPrice((low + high) / 2, 5, 60), 'Adana TB');
      }
    }
  }

  // 4a. Samsun Ticaret Borsası: Saman (Buğday) — en güncel satır ortalaması
  if (samsunSamanRes.status === 'fulfilled') {
    const text = stripTags(samsunSamanRes.value);
    const samanMatch = text.match(
      /\d{1,2}\.\d{1,2}\.202\d\s+(\d{1,2}(?:[.,]\d{1,2})?)\s+(\d{1,2}(?:[.,]\d{1,2})?)\s+(\d{1,2}(?:[.,]\d{1,2})?)/
    );
    if (samanMatch) {
      const avg = parseTrNumber(samanMatch[3]);
      setLive('saman', validPrice(avg, 1, 20), 'Samsun TB');
    }
  }

  // 4b. Samsun Ticaret Borsası: Ayçiçek Küspesi (×1.15 ATK36 düzeltmesi)
  if (samsunAtkRes.status === 'fulfilled') {
    const text = stripTags(samsunAtkRes.value);
    const atkMatch = text.match(
      /\d{1,2}\.\d{1,2}\.202\d\s+(\d{1,2}(?:[.,]\d{1,2})?)\s+(\d{1,2}(?:[.,]\d{1,2})?)\s+(\d{1,2}(?:[.,]\d{1,2})?)/
    );
    if (atkMatch) {
      const avg = parseTrNumber(atkMatch[3]);
      setLive('aycicek_kuspesi', avg !== null ? validPrice(avg * 1.15, 6, 45) : null, 'Samsun TB (ATK36)');
    }
  }

  // 5. Fon.org.tr: Soya Küspesi spot ₺/kg (×1.18 liman/teslim düzeltmesi)
  if (soyaRes.status === 'fulfilled') {
    const text = stripTags(soyaRes.value);
    const soyaMatch = text.match(/1\s*kg\s*Soya\s*Küspesi[^₺]{0,100}?(\d{1,2}[.,]\d{2})\s*₺/i);
    if (soyaMatch) {
      const spot = parseTrNumber(soyaMatch[1]);
      setLive('soya_kuspesi', spot !== null ? validPrice(spot * 1.18, 10, 65) : null, 'Fon.org.tr Spot');
    }
  }

  const liveCount = Object.values(quotes).filter((q) => q.origin === 'live').length;

  const payload: LivePricesResponse = {
    fetchedAt: new Date().toISOString(),
    liveCount,
    sourcesChecked,
    quotes,
  };

  return NextResponse.json(payload, {
    headers: {
      'Cache-Control': 'public, s-maxage=21600, stale-while-revalidate=86400',
    },
  });
}
