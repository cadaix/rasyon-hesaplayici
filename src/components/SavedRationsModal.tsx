'use client';

import { getStageById } from '@/data/stages';
import { SavedRation } from '@/types/ration';
import { ArrowUpRight, Trash2, X } from 'lucide-react';

interface SavedRationsModalProps {
  rations: SavedRation[];
  onLoad: (ration: SavedRation) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export default function SavedRationsModal({
  rations,
  onLoad,
  onDelete,
  onClose,
}: SavedRationsModalProps) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="saved-rations-title">
      <div className="modal-panel" style={{ maxWidth: 620 }}>
        <div className="modal-header">
          <h3 id="saved-rations-title" className="modal-title">
            Kayıtlı Rasyonlar ({rations.length})
          </h3>
          <button type="button" className="btn btn-ghost btn-xs" onClick={onClose} aria-label="Kapat">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {rations.length === 0 ? (
            <p style={{ textAlign: 'center', padding: '28px 12px', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Henüz kayıtlı rasyonunuz yok. Oluşturduğunuz rasyonları &ldquo;Rasyonu Kaydet&rdquo; butonu ile tarayıcınızda saklayabilirsiniz.
            </p>
          ) : (
            <div className="saved-list">
              {rations.map((r) => {
                const stage = getStageById(r.profile.stageId);
                return (
                  <div key={r.id} className="saved-item">
                    <div style={{ minWidth: 0 }}>
                      <div className="saved-item-title">{r.name}</div>
                      <div className="saved-item-meta">
                        {stage.shortTitle} · {r.profile.bodyWeightKg} kg · Skor{' '}
                        <strong className="mono">{r.score}/100</strong> ·{' '}
                        <strong className="mono">{r.costPerHeadDay.toFixed(2)} ₺/gün</strong>
                      </div>
                      <div className="saved-item-meta" style={{ fontSize: '0.72rem', opacity: 0.85 }}>
                        {r.summaryText} · {new Date(r.createdAt).toLocaleDateString('tr-TR')}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => onLoad(r)}
                      >
                        Yükle
                        <ArrowUpRight size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-sm"
                        aria-label="Sil"
                        onClick={() => onDelete(r.id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
}
