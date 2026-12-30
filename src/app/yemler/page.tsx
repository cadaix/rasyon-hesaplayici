'use client';

import { useEffect, useMemo, useState } from 'react';
import CustomFeedModal from '@/components/CustomFeedModal';
import { DEFAULT_FEEDS, FEED_CATEGORY_LABELS, FEED_CATEGORY_SHORT } from '@/data/feeds';
import {
  getMergedFeeds,
  loadCustomFeeds,
  loadFeedOverrides,
  saveCustomFeeds,
  saveFeedOverrides,
} from '@/lib/storage';
import { FeedCategory, FeedItem } from '@/types/ration';
import { Check, Edit3, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';

const CATS: ('all' | FeedCategory)[] = ['all', 'forage', 'grain', 'protein', 'compound', 'mineral'];

export default function FeedsLibraryPage() {
  const [feeds, setFeeds] = useState<FeedItem[]>(DEFAULT_FEEDS);
  const [category, setCategory] = useState<'all' | FeedCategory>('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingFeed, setEditingFeed] = useState<FeedItem | undefined>(undefined);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFeeds(getMergedFeeds());
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((c) => (c === msg ? null : c)), 3000);
  };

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
      const nextCustom = [...loadCustomFeeds(), feed];
      saveCustomFeeds(nextCustom);
      setFeeds((p) => [...p, feed]);
      showToast(`"${feed.name}" kütüphaneye eklendi.`);
    } else {
      const isDefault = DEFAULT_FEEDS.some((d) => d.id === feed.id);
      if (isDefault) {
        const overrides = loadFeedOverrides();
        overrides[feed.id] = { ...feed };
        saveFeedOverrides(overrides);
      } else {
        const nextCustom = loadCustomFeeds().map((c) => (c.id === feed.id ? feed : c));
        saveCustomFeeds(nextCustom);
      }
      setFeeds((p) => p.map((item) => (item.id === feed.id ? feed : item)));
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

  const handleResetDefaults = () => {
    if (!window.confirm('Varsayılan yem analizleri ve fiyat değişiklikleri sıfırlansın mı? Özel eklediğiniz yemler korunur.')) return;
    saveFeedOverrides({});
    setFeeds([...DEFAULT_FEEDS, ...loadCustomFeeds()]);
    showToast('Varsayılan NRC değerleri geri yüklendi.');
  };

  return (
    <div className="container">
      <div className="page-hero">
        <div>
          <h1 className="page-title">Yem Hammaddeleri Kütüphanesi</h1>
          <p className="page-subtitle">
            Arpa, buğday, mısır, yonca, küspeler, fabrikasyon yemler, melas ve minerallerin NRC/INRA kuru madde
            bazlı besin analizleri. Kendi laboratuvar sonuçlarınızı veya güncel fiyatlarınızı düzenleyebilirsiniz.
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
                    <td className="num mono" style={{ fontWeight: 700, color: 'var(--primary)' }}>
                      {feed.pricePerKgAsFed.toFixed(2)}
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
            Not: Tüm besin oranları ve enerji değerleri (ME/NEL Mcal/kg) <strong>Kuru Madde (KM)</strong> bazında gösterilmiştir. Fiyatlar taze (yediği formda) ₺/kg üzerindendir. Burada yaptığınız düzenlemeler rasyon hesaplayıcıya anında yansır.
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
