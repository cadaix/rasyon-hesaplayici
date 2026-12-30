'use client';

import { useState } from 'react';
import { NutrientTargets, OverrideableTargetKey, TargetOverrides } from '@/types/ration';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';

interface NutrientTargetsPanelProps {
  targets: NutrientTargets;
  overrides: TargetOverrides;
  onOverrideChange: (key: OverrideableTargetKey, value: number | undefined) => void;
  onResetOverrides: () => void;
}

export default function NutrientTargetsPanel({
  targets,
  overrides,
  onOverrideChange,
  onResetOverrides,
}: NutrientTargetsPanelProps) {
  const [editMode, setEditMode] = useState(false);
  const hasOverrides = Object.keys(overrides).length > 0;

  const renderTile = (
    key: OverrideableTargetKey,
    label: string,
    displayVal: string,
    subText: string,
    numericVal: number,
    step: number
  ) => {
    const isOver = typeof overrides[key] === 'number';
    return (
      <div key={key} className={`target-tile ${isOver ? 'overridden' : ''}`}>
        <span className="target-tile-label">
          {label}
          {isOver ? ' (Özel)' : ''}
        </span>
        {editMode ? (
          <input
            type="number"
            className="target-edit-input"
            step={step}
            min={0}
            value={overrides[key] ?? numericVal}
            onChange={(e) => {
              const raw = e.target.value;
              if (raw === '') {
                onOverrideChange(key, undefined);
              } else {
                const parsed = Number(raw);
                if (Number.isFinite(parsed) && parsed >= 0) {
                  onOverrideChange(key, parsed);
                }
              }
            }}
          />
        ) : (
          <span className="target-tile-value">{displayVal}</span>
        )}
        <span className="target-tile-sub">{subText}</span>
      </div>
    );
  };

  return (
    <section className="card" aria-labelledby="step-2-heading">
      <div className="card-header">
        <div className="card-header-left">
          <span className="step-badge">2</span>
          <div>
            <h2 id="step-2-heading" className="card-title">
              Günlük Besin Öğesi İhtiyaçları
            </h2>
            <p className="card-desc">
              {targets.standardLabel} · İsterseniz kendi besin hedeflerinizi elle girebilirsiniz.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {hasOverrides && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={onResetOverrides}>
              <RotateCcw size={14} />
              Otomatiğe Dön
            </button>
          )}
          <button
            type="button"
            id="btn-toggle-override"
            className={`btn btn-sm ${editMode ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setEditMode((v) => !v)}
          >
            <SlidersHorizontal size={14} />
            {editMode ? 'Düzenlemeyi Bitir' : 'Özel Besin Hedefi Gir'}
          </button>
        </div>
      </div>

      <div className="card-body">
        <div className="targets-grid">
          {renderTile(
            'dmiTargetKg',
            'Kuru Madde (KM)',
            `${targets.dmiTargetKg.toFixed(2)} kg`,
            `Aralık: ${targets.dmiMinKg.toFixed(2)}–${targets.dmiMaxKg.toFixed(2)} kg`,
            targets.dmiTargetKg,
            0.1
          )}
          {renderTile(
            'energyTargetMcal',
            targets.energyBasis === 'NEL' ? 'Net Enerji (NEL)' : 'Metabolik Enerji (ME)',
            `${targets.energyTargetMcal.toFixed(2)} Mcal`,
            targets.energyBasis === 'NEL'
              ? `≈ ${targets.meTargetMcal.toFixed(1)} Mcal ME`
              : `≈ ${targets.nelTargetMcal.toFixed(1)} Mcal NEL`,
            targets.energyTargetMcal,
            0.2
          )}
          {renderTile(
            'cpTargetG',
            'Ham Protein (HP)',
            `${targets.cpTargetG.toFixed(0)} g`,
            `Oran: %${targets.cpTargetPct.toFixed(1)} KM`,
            targets.cpTargetG,
            10
          )}
          {renderTile(
            'ndfMinPct',
            'Min NDF (Lif)',
            `%${targets.ndfMinPct.toFixed(1)}`,
            `Üst sınır: %${targets.ndfMaxPct.toFixed(0)} KM`,
            targets.ndfMinPct,
            1
          )}
          {renderTile(
            'starchMaxPct',
            'Maks Nişasta',
            `%${targets.starchMaxPct.toFixed(1)}`,
            'Rumen asidoz sınırı',
            targets.starchMaxPct,
            1
          )}
          {renderTile(
            'forageMinPct',
            'Kaba Yem Oranı',
            `%${targets.forageMinPct}–${targets.forageMaxPct}`,
            'Toplam KM içinde',
            targets.forageMinPct,
            2
          )}
          {renderTile(
            'caTargetG',
            'Kalsiyum (Ca)',
            `${targets.caTargetG.toFixed(1)} g`,
            `Ca:P min ${targets.caPRatioMin.toFixed(1)}:1`,
            targets.caTargetG,
            1
          )}
          {renderTile(
            'pTargetG',
            'Fosfor (P)',
            `${targets.pTargetG.toFixed(1)} g`,
            `Mg ≥ %${targets.mgTargetPct.toFixed(2)} · Na ≥ %${targets.naTargetPct.toFixed(2)}`,
            targets.pTargetG,
            1
          )}
        </div>

        <div className="breakdown-strip">
          <span className="breakdown-item">
            Yaşama Payı: <strong>{targets.breakdown.maintenanceMcal.toFixed(2)}</strong> Mcal
          </span>
          {targets.breakdown.productionMcal > 0 && (
            <span className="breakdown-item">
              Süt / Verim: <strong>{targets.breakdown.productionMcal.toFixed(2)}</strong> Mcal
            </span>
          )}
          {targets.breakdown.growthMcal > 0 && (
            <span className="breakdown-item">
              Büyüme / Besi: <strong>{targets.breakdown.growthMcal.toFixed(2)}</strong> Mcal
            </span>
          )}
          {targets.breakdown.pregnancyMcal > 0 && (
            <span className="breakdown-item">
              Gebelik: <strong>{targets.breakdown.pregnancyMcal.toFixed(2)}</strong> Mcal
            </span>
          )}
          <span className="breakdown-item">
            Vit A/D/E:{' '}
            <strong>
              {Math.round(targets.vitAIU / 1000)}k / {Math.round(targets.vitDIU / 1000)}k / {targets.vitEIU} IU
            </strong>
          </span>
        </div>
      </div>
    </section>
  );
}
