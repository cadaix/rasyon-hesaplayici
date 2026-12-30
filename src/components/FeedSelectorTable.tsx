'use client';

import { useMemo, useState } from 'react';
import { FARM_PRESETS, FEED_CATEGORY_LABELS, FEED_CATEGORY_SHORT } from '@/data/feeds';
import {
  AnimalProfile,
  FarmPreset,
  FeedCategory,
  FeedItem,
  FeedSelection,
  OptimizationMode,
  OptimizationResult,
} from '@/types/ration';
import { CheckCircle2, Edit3, Plus, RefreshCw, RotateCcw, Search, Sparkles, TriangleAlert } from 'lucide-react';

interface FeedSelectorTableProps {
  profile: AnimalProfile;
  feeds: FeedItem[];
  selections: FeedSelection[];
  lastOptResult: OptimizationResult | null;
  optMode: OptimizationMode;
  priceRefreshing: boolean;
  priceUpdatedAt: string;
  livePriceCount: number;
  customPriceCount: number;
  onRefreshPrices: () => void;
  onResetFeedPrice: (feedId: string) => void;
  onResetAllPrices: () => void;
  onOptModeChange: (mode: OptimizationMode) => void;
  onOptimize: () => void;
  onToggleFeed: (feedId: string, enabled: boolean) => void;
  onAmountChange: (feedId: string, amountAsFed: number) => void;
  onLimitChange: (feedId: string, field: 'minKgAsFed' | 'maxKgAsFed', value: number | undefined) => void;
  onPriceChange: (feedId: string, price: number) => void;
  onApplyPreset: (preset: FarmPreset) => void;
  onClearAmounts: () => void;
  onOpenNewFeed: () => void;
  onEditFeed: (feed: FeedItem) => void;
}

const CATEGORY_ORDER: ('all' | 'enabled' | FeedCategory)[] = [
  'all',
  'enabled',
  'forage',
  'grain',
  'protein',
  'compound',
  'mineral',
];

export default function FeedSelectorTable({
  profile,
  feeds,
  selections,
  lastOptResult,
  optMode,
  priceRefreshing,
  priceUpdatedAt,
  livePriceCount,
  customPriceCount,
  onRefreshPrices,
  onResetFeedPrice,
  onResetAllPrices,
  onOptModeChange,
  onOptimize,
  onToggleFeed,
  onAmountChange,
  onLimitChange,
  onPriceChange,
  onApplyPreset,
  onClearAmounts,
  onOpenNewFeed,
  onEditFeed,
}: FeedSelectorTableProps) {
  const [filterCat, setFilterCat] = useState<'all' | 'enabled' | FeedCategory>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [showLimits, setShowLimits] = useState(false);

  const selectionMap = useMemo(
    () => new Map(selections.map((s) => [s.feedId, s])),
    [selections]
  );

  const enabledCount = useMemo(
    () => selections.filter((s) => s.enabled).length,
    [selections]
  );

  const filteredFeeds = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return feeds.filter((feed) => {
      const sel = selectionMap.get(feed.id);
      if (filterCat === 'enabled' && !sel?.enabled) return false;
      if (filterCat !== 'all' && filterCat !== 'enabled' && feed.category !== filterCat) return false;
      if (q && !feed.name.toLowerCase().includes(q) && !feed.shortName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [feeds, selectionMap, filterCat, searchTerm]);

  const totalDm = useMemo(() => {
    let sum = 0;
    for (const f of feeds) {
      const sel = selectionMap.get(f.id);
      if (sel?.enabled && sel.amountAsFed > 0) {
        sum += sel.amountAsFed * (f.dmPct / 100);
      }
    }
    return sum;
  }, [feeds, selectionMap]);

  const catLabel = (c: 'all' | 'enabled' | FeedCategory) => {
    if (c === 'all') return `Tümü (${feeds.length})`;
    if (c === 'enabled') return `Seçili (${enabledCount})`;
    return FEED_CATEGORY_LABELS[c];
  };

  return (
    <section className="card" aria-labelledby="step-3-heading">
      <div className="card-header">
        <div className="card-header-left">
          <span className="step-badge">3</span>
          <div>
            <h2 id="step-3-heading" className="card-title">
              Eldeki Yemler ve Günlük Miktarlar
            </h2>
            <p className="card-desc">
              Elinizdeki yemleri işaretleyin, fiyatları güncelleyin ve tek tıkla en iyi rasyonu oluşturun.
            </p>
          </div>
        </div>

        <button type="button" id="btn-add-custom-feed" className="btn btn-secondary btn-sm" onClick={onOpenNewFeed}>
          <Plus size={15} />
          Özel Yem Ekle
        </button>
      </div>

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
                id="btn-reset-all-prices"
                className="btn btn-ghost btn-xs"
                onClick={onResetAllPrices}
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
              onClick={onRefreshPrices}
            >
              <RefreshCw size={13} className={priceRefreshing ? 'spin' : ''} />
              {priceRefreshing ? 'Güncelleniyor...' : 'İnternetten Güncelle'}
            </button>
          </div>
        </div>

        {/* Hızlı Çiftlik Şablonları */}
        <div className="preset-bar">
          <span className="preset-label">Hızlı Yem Şablonu:</span>
          {FARM_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="btn btn-secondary btn-xs"
              title={preset.description}
              onClick={() => onApplyPreset(preset)}
            >
              {preset.name}
            </button>
          ))}
        </div>

        {/* Optimizasyon Çubuğu */}
        <div className="optimizer-bar">
          <div className="optimizer-left">
            <span className="field-label" style={{ color: 'var(--primary)' }}>
              Optimizasyon Modu:
            </span>
            <button
              type="button"
              id="btn-mode-cost"
              className={`mode-pill ${optMode === 'cost' ? 'active' : ''}`}
              onClick={() => onOptModeChange('cost')}
            >
              Ekonomik &amp; Dengeli
            </button>
            <button
              type="button"
              id="btn-mode-nutrition"
              className={`mode-pill ${optMode === 'nutrition' ? 'active' : ''}`}
              onClick={() => onOptModeChange('nutrition')}
            >
              Maks. Besin Uyumu
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClearAmounts}>
              Sıfırla
            </button>
            <button type="button" id="btn-optimize-ration" className="btn btn-primary" onClick={onOptimize}>
              <Sparkles size={16} />
              En İyi Rasyonu Oluştur
            </button>
          </div>
        </div>

        {lastOptResult && (
          <div className={`opt-status-banner ${lastOptResult.analysis.score < 88 ? 'partial' : ''}`}>
            {lastOptResult.analysis.score >= 88 ? (
              <CheckCircle2 size={17} style={{ flexShrink: 0, marginTop: 2 }} />
            ) : (
              <TriangleAlert size={17} style={{ flexShrink: 0, marginTop: 2 }} />
            )}
            <div>
              <strong>{lastOptResult.statusMessage}</strong>{' '}
              <span className="mono" style={{ opacity: 0.8 }}>
                (Skor: {lastOptResult.analysis.score}/100 · {lastOptResult.solverIterations} iterasyon)
              </span>
              {lastOptResult.unmetNotes.length > 0 && (
                <ul className="opt-unmet-list">
                  {lastOptResult.unmetNotes.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* Kategori Filtresi ve Arama */}
        <div className="filter-row">
          <div className="category-pills">
            {CATEGORY_ORDER.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`cat-pill ${filterCat === cat ? 'active' : ''}`}
                onClick={() => setFilterCat(cat)}
              >
                {catLabel(cat)}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.77rem', fontWeight: 600, color: 'var(--text-secondary)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={showLimits}
                onChange={(e) => setShowLimits(e.target.checked)}
                style={{ accentColor: 'var(--primary)' }}
              />
              Min/Maks Kilitle
            </label>
            <div className="search-input-wrap">
              <Search size={14} className="search-icon" />
              <input
                type="text"
                className="search-input"
                placeholder="Yem ara..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Yem Tablosu */}
        <div className="mobile-scroll-hint">← Tüm sütunlar için tabloyu yana kaydırın →</div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: 34 }}>Var</th>
                <th>Yem Hammaddesi</th>
                <th className="num">Fiyat (₺/kg)</th>
                <th className="num">Taze (kg/gün)</th>
                <th className="num">KM (kg)</th>
                <th className="num">KM Payı</th>
                {showLimits && <th className="num">Min–Maks (kg)</th>}
                <th style={{ width: 36 }} aria-label="Düzenle" />
              </tr>
            </thead>
            <tbody>
              {filteredFeeds.map((feed) => {
                const sel = selectionMap.get(feed.id) ?? {
                  feedId: feed.id,
                  enabled: false,
                  amountAsFed: 0,
                };
                const dmKg = sel.enabled ? sel.amountAsFed * (feed.dmPct / 100) : 0;
                const share = totalDm > 0 ? (dmKg / totalDm) * 100 : 0;
                const step = profile.species === 'small_ruminant' ? (feed.category === 'mineral' ? 0.005 : 0.05) : (feed.category === 'mineral' ? 0.01 : 0.1);

                return (
                  <tr key={feed.id} className={sel.enabled ? 'row-enabled' : 'row-disabled'}>
                    <td>
                      <input
                        type="checkbox"
                        className="feed-checkbox"
                        id={`check-feed-${feed.id}`}
                        aria-label={`${feed.name} mevcut`}
                        checked={sel.enabled}
                        onChange={(e) => onToggleFeed(feed.id, e.target.checked)}
                      />
                    </td>
                    <td>
                      <div className="feed-name-cell">
                        <div className="feed-name-row">
                          <span className="feed-name-text">{feed.name}</span>
                          <span className={`cat-tag ${feed.category}`}>
                            {FEED_CATEGORY_SHORT[feed.category]}
                          </span>
                        </div>
                        <span className="feed-sub-meta mono">
                          KM %{feed.dmPct} · HP %{feed.cpPct} · ME {feed.meMcalPerKgDm.toFixed(2)} · NDF %{feed.ndfPct}
                        </span>
                      </div>
                    </td>
                    <td className="num">
                      <div className="price-cell-wrap">
                        <input
                          type="number"
                          id={`price-${feed.id}`}
                          className="table-input compact"
                          aria-label={`${feed.name} fiyatı`}
                          min={0}
                          step={0.1}
                          value={feed.pricePerKgAsFed}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            if (Number.isFinite(v) && v >= 0) onPriceChange(feed.id, v);
                          }}
                        />
                        <div className="price-origin-row">
                          {feed.priceOrigin === 'custom' && !feed.isCustom ? (
                            <>
                              <span
                                className="price-origin-badge custom"
                                title="Sizin düzenlediğiniz özel fiyat"
                              >
                                Özel
                              </span>
                              <button
                                type="button"
                                id={`reset-price-${feed.id}`}
                                className="price-reset-btn"
                                title="Piyasa fiyatına döndür"
                                aria-label={`${feed.name} fiyatını piyasa fiyatına döndür`}
                                onClick={() => onResetFeedPrice(feed.id)}
                              >
                                <RotateCcw size={10} />
                              </button>
                            </>
                          ) : feed.priceOrigin === 'live' ? (
                            <span
                              className="price-origin-badge live"
                              title={`Canlı: ${feed.priceSource ?? 'İnternet'} (${feed.priceUpdatedAt ?? priceUpdatedAt})`}
                            >
                              Canlı · {feed.priceSource}
                            </span>
                          ) : (
                            <span
                              className="price-origin-badge reference"
                              title={`${feed.priceSource ?? 'Piyasa Ref.'} (${feed.priceUpdatedAt ?? priceUpdatedAt})`}
                            >
                              {feed.isCustom ? 'Özel Yem' : 'Piyasa Ref.'}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="num">
                      <input
                        type="number"
                        id={`amount-${feed.id}`}
                        className="table-input"
                        aria-label={`${feed.name} günlük miktar`}
                        disabled={!sel.enabled}
                        min={0}
                        step={step}
                        value={sel.enabled ? sel.amountAsFed : 0}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v) && v >= 0) onAmountChange(feed.id, v);
                        }}
                      />
                    </td>
                    <td className="num mono" style={{ fontWeight: dmKg > 0 ? 700 : 400 }}>
                      {dmKg > 0 ? dmKg.toFixed(2) : '—'}
                    </td>
                    <td className="num mono" style={{ color: share > 0 ? 'var(--primary)' : 'var(--text-muted)' }}>
                      {share > 0 ? `%${share.toFixed(1)}` : '—'}
                    </td>
                    {showLimits && (
                      <td className="num">
                        <span className="limit-inputs">
                          <input
                            type="number"
                            className="table-input compact"
                            placeholder="min"
                            disabled={!sel.enabled}
                            min={0}
                            step={0.1}
                            value={sel.minKgAsFed ?? ''}
                            onChange={(e) => {
                              const v = e.target.value === '' ? undefined : Number(e.target.value);
                              onLimitChange(feed.id, 'minKgAsFed', v);
                            }}
                          />
                          <input
                            type="number"
                            className="table-input compact"
                            placeholder="maks"
                            disabled={!sel.enabled}
                            min={0}
                            step={0.1}
                            value={sel.maxKgAsFed ?? ''}
                            onChange={(e) => {
                              const v = e.target.value === '' ? undefined : Number(e.target.value);
                              onLimitChange(feed.id, 'maxKgAsFed', v);
                            }}
                          />
                        </span>
                      </td>
                    )}
                    <td>
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs"
                        title="Yem analizini düzenle"
                        onClick={() => onEditFeed(feed)}
                      >
                        <Edit3 size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}

              {filteredFeeds.length === 0 && (
                <tr>
                  <td colSpan={showLimits ? 8 : 7} style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>
                    Aramanızla eşleşen yem bulunamadı.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
