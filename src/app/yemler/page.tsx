'use client';

import { useEffect, useMemo, useState } from 'react';
import CustomFeedModal from '@/components/CustomFeedModal';
import { BASELINE_PRICE_DATE, DEFAULT_FEEDS, FEED_CATEGORY_LABELS, FEED_CATEGORY_SHORT } from '@/data/feeds';
import {
  clearAllPriceOverrides,
  clearFeedPriceOverride,
  getCustomPriceOverrideCount,
  getMergedFeeds,
  isMarketCacheFresh,
  loadCustomFeeds,
  loadFeedOverrides,
  loadMarketPrices,
  saveCustomFeeds,
  saveFeedOverrides,
  saveMarketPrices,
} from '@/lib/storage';
import { FeedCategory, FeedItem, LivePricesResponse } from '@/types/ration';
import { Check, Edit3, Plus, RefreshCw, RotateCcw, Search, Trash2 } from 'lucide-react';

const CATS: ('all' | FeedCategory)[] = ['all', 'forage', 'grain', 'protein', 'compound', 'mineral'];

export default function FeedsLibraryPage() {
  const [feeds, setFeeds] = useState<FeedItem[]>(DEFAULT_FEEDS);
  const [category, setCategory] = useState<'all' | FeedCategory>('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingFeed, setEditingFeed] = useState<FeedItem | undefined>(undefined);
  const [toast, setToast] = useState<string | null>(null);

  const [priceRefreshing, setPriceRefreshing] = useState(false);
  const [priceUpdatedAt, setPriceUpdatedAt] = useState(BASELINE_PRICE_DATE);
  const [livePriceCount, setLivePriceCount] = useState(0);
  const [customPriceCount, setCustomPriceCount] = useState(0);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((c) => (c === msg ? null : c)), 3000);
  };

  const syncPriceMeta = (merged: FeedItem[]) => {
    setLivePriceCount(merged.filter((f) => f.priceOrigin === 'live').length);
    setCustomPriceCount(getCustomPriceOverrideCount());
    const cache = loadMarketPrices();
    if (cache?.fetchedAt) {
      const d = new Date(cache.fetchedAt);
      if (Number.isFinite(d.getTime())) {
        setPriceUpdatedAt(
          new Intl.DateTimeFormat('tr-TR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            timeZone: 'Europe/Istanbul',
          }).format(d)
        );
      }
    } else {
      setPriceUpdatedAt(BASELINE_PRICE_DATE);
    }
  };

  const fetchLatestPrices = async (silent: boolean) => {
    setPriceRefreshing(true);
    try {
      const res = await fetch('/api/feed-prices');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as LivePricesResponse;
      saveMarketPrices(data);
      const merged = getMergedFeeds();
      setFeeds(merged);
      syncPriceMeta(merged);
      if (!silent) {
        if (data.liveCount > 0) {
          showToast(`${data.liveCount} yem fiyatı internetten güncellendi.`);
        } else {
          showToast('Canlı borsa verisine ulaşılamadı; Aralık 2026 referans fiyatları kullanılıyor.');
        }
      }
    } catch {
      if (!silent) {
        showToast('Bağlantı hatası nedeniyle mevcut fiyatlar korundu.');
      }
    } finally {
      setPriceRefreshing(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const merged = getMergedFeeds();
      setFeeds(merged);
      syncPriceMeta(merged);
      if (!isMarketCacheFresh(loadMarketPrices())) {
        void fetchLatestPrices(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return feeds.filter((f) => {
      if (category !== 'all' && f.category !== category) return false;
      if (q && !f.name.toLowerCase().includes(q) && !f.notes.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [feeds, category, search]);

  const handleSave = (feed: FeedItem, isNew: boolean) => {
    if (isNew) {
      const nextCustom = [...loadCustomFeeds(), { ...feed, priceOrigin: 'custom' as const, priceSource: 'Özel Yem' }];
      saveCustomFeeds(nextCustom);
      setFeeds((p) => [...p, { ...feed, priceOrigin: 'custom', priceSource: 'Özel Yem' }]);
      showToast(`"${feed.name}" kütüphaneye eklendi.`);
    } else {
      const isDefault = DEFAULT_FEEDS.some((d) => d.id === feed.id);
      if (isDefault) {
        const overrides = loadFeedOverrides();
        overrides[feed.id] = {
          ...feed,
          priceOrigin: 'custom',
          priceSource: 'Özel (Siz)',
        };
        saveFeedOverrides(overrides);
        const merged = getMergedFeeds();
        setFeeds(merged);
        syncPriceMeta(merged);
      } else {
        const nextCustom = loadCustomFeeds().map((c) => (c.id === feed.id ? feed : c));
        saveCustomFeeds(nextCustom);
        setFeeds((p) => p.map((item) => (item.id === feed.id ? feed : item)));
      }
      showToast(`"${feed.name}" güncellendi.`);
    }
    setModalOpen(false);
    setEditingFeed(undefined);
  };

  const handleDeleteCustom = (feed: FeedItem) => {
    const nextCustom = loadCustomFeeds().filter((c) => c.id !== feed.id);
    saveCustomFeeds(nextCustom);
    setFeeds((p) => p.filter((x) => x.id !== feed.id));
    showToast(`"${feed.name}" silindi.`);
  };

  const handleResetFeedPrice = (feedId: string) => {
    clearFeedPriceOverride(feedId);
    const merged = getMergedFeeds();
    setFeeds(merged);
    syncPriceMeta(merged);
    showToast('Fiyat güncel piyasa değerine döndürüldü.');
  };

  const handleResetAllPrices = () => {
    clearAllPriceOverrides();
    const merged = getMergedFeeds();
    setFeeds(merged);
    syncPriceMeta(merged);
    showToast('Özel fiyatlar piyasa değerlerine döndürüldü.');
  };

  const handleResetDefaults = () => {
    if (!window.confirm('Varsayılan yem analizleri ve fiyat değişiklikleri sıfırlansın mı? Özel eklediğiniz yemler korunur.')) return;
    saveFeedOverrides({});
    const merged = getMergedFeeds();
    setFeeds(merged);
    syncPriceMeta(merged);
    showToast('Varsayılan NRC değerleri ve piyasa fiyatları geri yüklendi.');
  };

  return (
    <div className="container">
      <div className="page-hero">
        <div>
          <h1 className="page-title">Yem Hammaddeleri Kütüphanesi</h1>
          <p className="page-subtitle">
            Arpa, buğday, mısır, yonca, küspeler, fabrikasyon yemler, melas ve minerallerin NRC/INRA kuru madde
            bazlı besin analizleri ve güncel Türkiye piyasa fiyatları. İstediğiniz yemi düzenleyebilirsiniz.
          </p>
        </div>

        <div className="hero-actions">
          <button type="button" className="btn btn-secondary" onClick={handleResetDefaults}>
            <RotateCcw size={15} />
            Varsayılana Dön
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditingFeed(undefined);
              setModalOpen(true);
            }}
          >
            <Plus size={16} />
            Özel Yem Ekle
          </button>
        </div>
      </div>

      <section className="card">
        <div className="card-body">
          {/* Piyasa Fiyatları Şeridi */}
          <div className="market-price-bar">
            <div className="market-price-info">
              <span className={`market-dot ${livePriceCount > 0 ? 'live' : 'ref'}`} aria-hidden="true" />
              <span>
                <strong>Piyasa Fiyatları</strong> · {priceUpdatedAt}
                {livePriceCount > 0 ? ` · ${livePriceCount} canlı borsa` : ' · Aralık 2026 ref.'}
                {' · Elle düzenlediğiniz fiyatlar korunur'}
              </span>
            </div>
            <div className="market-price-actions">
              {customPriceCount > 0 && (
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  onClick={handleResetAllPrices}
                >
                  <RotateCcw size={13} />
                  Özel Fiyatları Sıfırla ({customPriceCount})
                </button>
              )}
              <button
                type="button"
                id="btn-refresh-prices"
                className="btn btn-secondary btn-xs"
                disabled={priceRefreshing}
                onClick={() => void fetchLatestPrices(false)}
              >
                <RefreshCw size={13} className={priceRefreshing ? 'spin' : ''} />
                {priceRefreshing ? 'Güncelleniyor...' : 'İnternetten Güncelle'}
              </button>
            </div>
          </div>

          <div className="filter-row">
            <div className="category-pills">
              {CATS.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`cat-pill ${category === cat ? 'active' : ''}`}
                  onClick={() => setCategory(cat)}
                >
                  {cat === 'all' ? `Tümü (${feeds.length})` : FEED_CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>

            <div className="search-input-wrap">
              <Search size={14} className="search-icon" />
              <input
                type="text"
                className="search-input"
                placeholder="Yem veya notlarda ara..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="mobile-scroll-hint">← Tüm sütunlar için tabloyu yana kaydırın →</div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Yem Adı</th>
                  <th className="num">KM %</th>
                  <th className="num">HP %</th>
                  <th className="num">ME (Mcal)</th>
                  <th className="num">NEL (Mcal)</th>
                  <th className="num">NDF %</th>
                  <th className="num">ADF %</th>
                  <th className="num">Nişasta %</th>
                  <th className="num">Ca %</th>
                  <th className="num">P %</th>
                  <th className="num">K %</th>
                  <th className="num">Maks %</th>
                  <th className="num">Fiyat (₺)</th>
                  <th style={{ width: 72 }} />
                </tr>
              </thead>
              <tbody>
                {filtered.map((feed) => (
                  <tr key={feed.id}>
                    <td>
                      <div className="feed-name-cell" style={{ minWidth: 220 }}>
                        <div className="feed-name-row">
                          <span className="feed-name-text">{feed.name}</span>
                          <span className={`cat-tag ${feed.category}`}>
                            {FEED_CATEGORY_SHORT[feed.category]}
                          </span>
                          {feed.isCustom && (
                            <span className="cat-tag compound">Özel</span>
                          )}
                        </div>
                        <span className="feed-sub-meta">{feed.notes || '—'}</span>
                      </div>
                    </td>
                    <td className="num mono">{feed.dmPct}</td>
                    <td className="num mono" style={{ fontWeight: 700 }}>{feed.cpPct.toFixed(1)}</td>
                    <td className="num mono">{feed.meMcalPerKgDm.toFixed(2)}</td>
                    <td className="num mono">{feed.nelMcalPerKgDm.toFixed(2)}</td>
                    <td className="num mono">{feed.ndfPct}</td>
                    <td className="num mono">{feed.adfPct}</td>
                    <td className="num mono">{feed.starchPct}</td>
                    <td className="num mono">{feed.caPct.toFixed(2)}</td>
                    <td className="num mono">{feed.pPct.toFixed(2)}</td>
                    <td className="num mono">{feed.kPct.toFixed(2)}</td>
                    <td className="num mono">%{feed.maxPctDmGeneral}</td>
                    <td className="num">
                      <div className="price-cell-wrap">
                        <span className="mono" style={{ fontWeight: 700, color: 'var(--primary)' }}>
                          {feed.pricePerKgAsFed.toFixed(2)}
                        </span>
                        <div className="price-origin-row">
                          {feed.priceOrigin === 'custom' && !feed.isCustom ? (
                            <>
                              <span className="price-origin-badge custom">Özel</span>
                              <button
                                type="button"
                                className="price-reset-btn"
                                title="Piyasa fiyatına döndür"
                                aria-label={`${feed.name} fiyatını piyasa fiyatına döndür`}
                                onClick={() => handleResetFeedPrice(feed.id)}
                              >
                                <RotateCcw size={10} />
                              </button>
                            </>
                          ) : feed.priceOrigin === 'live' ? (
                            <span
                              className="price-origin-badge live"
                              title={`Canlı: ${feed.priceSource} (${feed.priceUpdatedAt})`}
                            >
                              Canlı · {feed.priceSource}
                            </span>
                          ) : (
                            <span
                              className="price-origin-badge reference"
                              title={`${feed.priceSource ?? 'Piyasa Ref.'} (${feed.priceUpdatedAt ?? priceUpdatedAt})`}
                            >
                              {feed.isCustom ? 'Özel Yem' : feed.priceSource ?? 'Piyasa Ref.'}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs"
                        title="Düzenle"
                        onClick={() => {
                          setEditingFeed(feed);
                          setModalOpen(true);
                        }}
                      >
                        <Edit3 size={14} />
                      </button>
                      {feed.isCustom && (
                        <button
                          type="button"
                          className="btn btn-danger-ghost btn-xs"
                          title="Sil"
                          onClick={() => handleDeleteCustom(feed)}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: '0.77rem', color: 'var(--text-muted)', marginTop: 12 }}>
            Not: Tüm besin oranları ve enerji değerleri (ME/NEL Mcal/kg) <strong>Kuru Madde (KM)</strong> bazında gösterilmiştir. Fiyatlar taze (yediği formda) ₺/kg üzerindendir. Canlı fiyatlar TÜRİB, Bor Şeker, Adana TB, Samsun TB ve Fon.org.tr üzerinden çekilir; erişilemeyen kalemlerde Aralık 2026 referansları kullanılır.
          </p>
        </div>
      </section>

      {modalOpen && (
        <CustomFeedModal
          initialFeed={editingFeed}
          onSave={handleSave}
          onClose={() => {
            setModalOpen(false);
            setEditingFeed(undefined);
          }}
        />
      )}

      {toast && (
        <div className="toast" role="status">
          <Check size={16} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
