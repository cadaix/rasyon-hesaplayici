'use client';

import { useState } from 'react';
import { FEED_CATEGORY_LABELS } from '@/data/feeds';
import { FeedCategory, FeedItem } from '@/types/ration';
import { X } from 'lucide-react';

interface CustomFeedModalProps {
  /** Düzenlenen mevcut yem (undefined ise yeni yem ekleme modu) */
  initialFeed?: FeedItem;
  onSave: (feed: FeedItem, isNew: boolean) => void;
  onClose: () => void;
}

const EMPTY_FEED: FeedItem = {
  id: '',
  name: '',
  shortName: '',
  category: 'forage',
  dmPct: 88,
  cpPct: 12,
  meMcalPerKgDm: 2.2,
  nelMcalPerKgDm: 1.35,
  ndfPct: 45,
  adfPct: 28,
  starchPct: 5,
  caPct: 0.5,
  pPct: 0.25,
  mgPct: 0.2,
  kPct: 1.5,
  naPct: 0.05,
  pricePerKgAsFed: 8,
  maxPctDmGeneral: 40,
  maxPctDmYoung: 25,
  notes: '',
  isCustom: true,
};

export default function CustomFeedModal({ initialFeed, onSave, onClose }: CustomFeedModalProps) {
  const isNew = !initialFeed;
  const [form, setForm] = useState<FeedItem>(() =>
    initialFeed ? { ...initialFeed } : { ...EMPTY_FEED }
  );
  const [error, setError] = useState('');

  const setNum = (key: keyof FeedItem, raw: string) => {
    const val = Number(raw);
    if (Number.isFinite(val)) {
      setForm((prev) => ({ ...prev, [key]: val }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('Lütfen yem adını girin.');
      return;
    }
    if (form.dmPct <= 5 || form.dmPct > 100) {
      setError('Kuru madde (KM %) 5 ile 100 arasında olmalıdır.');
      return;
    }
    const clean: FeedItem = {
      ...form,
      id: isNew ? `custom_${Date.now()}` : form.id,
      name: form.name.trim(),
      shortName: (form.shortName || form.name).trim().slice(0, 18),
      isCustom: isNew ? true : form.isCustom,
    };
    onSave(clean, isNew);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="custom-feed-title">
      <div className="modal-panel">
        <div className="modal-header">
          <h3 id="custom-feed-title" className="modal-title">
            {isNew ? 'Yeni Özel Yem Ekle' : `Yem Analizini Düzenle: ${initialFeed?.shortName}`}
          </h3>
          <button type="button" className="btn btn-ghost btn-xs" onClick={onClose} aria-label="Kapat">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 14 }}>
              Tüm besin değerlerini <strong>Kuru Madde (KM)</strong> bazında girin; fiyat ise <strong>taze (yediği formda) ₺/kg</strong> olmalıdır.
            </p>

            {error && (
              <div className="alert-item critical" style={{ marginBottom: 14 }}>
                <span>{error}</span>
              </div>
            )}

            <div className="form-grid-2" style={{ marginBottom: 12 }}>
              <label className="input-field">
                <span className="field-label">Yem Adı *</span>
                <input
                  type="text"
                  className="input-control"
                  placeholder="Örn: Fiğ Kuru Otu (1. Biçim)"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                />
              </label>

              <label className="input-field">
                <span className="field-label">Kategori</span>
                <select
                  className="input-control"
                  value={form.category}
                  onChange={(e) => setForm((p) => ({ ...p, category: e.target.value as FeedCategory }))}
                >
                  {(Object.keys(FEED_CATEGORY_LABELS) as FeedCategory[]).map((k) => (
                    <option key={k} value={k}>
                      {FEED_CATEGORY_LABELS[k]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="form-grid-3" style={{ marginBottom: 12 }}>
              <label className="input-field">
                <span className="field-label">Fiyat (₺/kg taze)</span>
                <input
                  type="number"
                  className="input-control mono"
                  step={0.1}
                  min={0}
                  value={form.pricePerKgAsFed}
                  onChange={(e) => setNum('pricePerKgAsFed', e.target.value)}
                />
              </label>
              <label className="input-field">
                <span className="field-label">Kuru Madde (%)</span>
                <input
                  type="number"
                  className="input-control mono"
                  step={0.5}
                  min={5}
                  max={100}
                  value={form.dmPct}
                  onChange={(e) => setNum('dmPct', e.target.value)}
                />
              </label>
              <label className="input-field">
                <span className="field-label">Ham Protein (% KM)</span>
                <input
                  type="number"
                  className="input-control mono"
                  step={0.1}
                  min={0}
                  max={100}
                  value={form.cpPct}
                  onChange={(e) => setNum('cpPct', e.target.value)}
                />
              </label>
              <label className="input-field">
                <span className="field-label">ME (Mcal/kg KM)</span>
                <input
                  type="number"
                  className="input-control mono"
                  step={0.01}
                  min={0}
                  max={6}
                  value={form.meMcalPerKgDm}
                  onChange={(e) => setNum('meMcalPerKgDm', e.target.value)}
                />
              </label>
              <label className="input-field">
                <span className="field-label">NEL (Mcal/kg KM)</span>
                <input
                  type="number"
                  className="input-control mono"
                  step={0.01}
                  min={0}
                  max={5}
                  value={form.nelMcalPerKgDm}
                  onChange={(e) => setNum('nelMcalPerKgDm', e.target.value)}
                />
              </label>
              <label className="input-field">
                <span className="field-label">Nişasta (% KM)</span>
                <input
                  type="number"
                  className="input-control mono"
                  step={0.5}
                  min={0}
                  max={95}
                  value={form.starchPct}
                  onChange={(e) => setNum('starchPct', e.target.value)}
                />
              </label>
              <label className="input-field">
                <span className="field-label">NDF (% KM)</span>
                <input
                  type="number"
                  className="input-control mono"
                  step={0.5}
                  min={0}
                  max={95}
                  value={form.ndfPct}
                  onChange={(e) => setNum('ndfPct', e.target.value)}
                />
              </label>
              <label className="input-field">
                <span className="field-label">ADF (% KM)</span>
                <input
                  type="number"
                  className="input-control mono"
                  step={0.5}
                  min={0}
                  max={85}
                  value={form.adfPct}
                  onChange={(e) => setNum('adfPct', e.target.value)}
                />
              </label>
              <label className="input-field">
                <span className="field-label">Maks Oran (% KM)</span>
                <input
                  type="number"
                  className="input-control mono"
                  step={1}
                  min={1}
                  max={100}
                  value={form.maxPctDmGeneral}
                  onChange={(e) => setNum('maxPctDmGeneral', e.target.value)}
                />
              </label>
              <label className="input-field">
                <span className="field-label">Kalsiyum (% KM)</span>
                <input
                  type="number"
                  className="input-control mono"
                  step={0.01}
                  min={0}
                  max={45}
                  value={form.caPct}
                  onChange={(e) => setNum('caPct', e.target.value)}
                />
              </label>
              <label className="input-field">
                <span className="field-label">Fosfor (% KM)</span>
                <input
                  type="number"
                  className="input-control mono"
                  step={0.01}
                  min={0}
                  max={30}
                  value={form.pPct}
                  onChange={(e) => setNum('pPct', e.target.value)}
                />
              </label>
              <label className="input-field">
                <span className="field-label">Potasyum (% KM)</span>
                <input
                  type="number"
                  className="input-control mono"
                  step={0.05}
                  min={0}
                  max={15}
                  value={form.kPct}
                  onChange={(e) => setNum('kPct', e.target.value)}
                />
              </label>
            </div>

            <label className="input-field">
              <span className="field-label">Kısa Not / Kaynak</span>
              <input
                type="text"
                className="input-control"
                placeholder="Örn: Laboratuvar analiz raporu, 2026 hasadı"
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              />
            </label>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              İptal
            </button>
            <button type="submit" className="btn btn-primary">
              {isNew ? 'Yemi Kaydet' : 'Değişiklikleri Kaydet'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
