'use client';

import { getStageById, getStagesFor } from '@/data/stages';
import { AnimalProfile, Purpose, SmallRuminantSubtype, Species, StageId } from '@/types/ration';
import { AlertCircle } from 'lucide-react';

interface AnimalProfileFormProps {
  profile: AnimalProfile;
  onSpeciesChange: (species: Species) => void;
  onPurposeChange: (purpose: Purpose) => void;
  onStageChange: (stageId: StageId) => void;
  onSubtypeChange: (subtype: SmallRuminantSubtype) => void;
  onFieldChange: <K extends keyof AnimalProfile>(key: K, value: AnimalProfile[K]) => void;
}

export default function AnimalProfileForm({
  profile,
  onSpeciesChange,
  onPurposeChange,
  onStageChange,
  onSubtypeChange,
  onFieldChange,
}: AnimalProfileFormProps) {
  const availableStages = getStagesFor(profile.species, profile.purpose);
  const activeStage = getStageById(profile.stageId);

  const parseNum = (val: string, fallback: number): number => {
    const num = Number(val);
    return Number.isFinite(num) ? num : fallback;
  };

  return (
    <section className="card" aria-labelledby="step-1-heading">
      <div className="card-header">
        <div className="card-header-left">
          <span className="step-badge">1</span>
          <div>
            <h2 id="step-1-heading" className="card-title">
              Hayvan Türü, Üretim Amacı ve Dönem
            </h2>
            <p className="card-desc">
              Canlı ağırlık ve dönem seçildiğinde NRC enerji, protein ve mineral ihtiyaçları otomatik güncellenir.
            </p>
          </div>
        </div>
      </div>

      <div className="card-body">
        <div className="control-row">
          <div className="control-group">
            <span className="field-label">Hayvan Türü</span>
            <div className="segmented" role="group" aria-label="Hayvan türü">
              <button
                type="button"
                id="btn-species-cattle"
                className={`seg-btn ${profile.species === 'cattle' ? 'active' : ''}`}
                onClick={() => onSpeciesChange('cattle')}
              >
                Büyükbaş
              </button>
              <button
                type="button"
                id="btn-species-small"
                className={`seg-btn ${profile.species === 'small_ruminant' ? 'active' : ''}`}
                onClick={() => onSpeciesChange('small_ruminant')}
              >
                Küçükbaş
              </button>
            </div>
          </div>

          {profile.species === 'small_ruminant' && (
            <div className="control-group control-group-compact">
              <span className="field-label">Alt Tür</span>
              <div className="segmented" role="group" aria-label="Küçükbaş alt türü">
                <button
                  type="button"
                  id="btn-subtype-sheep"
                  className={`seg-btn ${profile.subtype === 'sheep' ? 'active' : ''}`}
                  onClick={() => onSubtypeChange('sheep')}
                >
                  Koyun
                </button>
                <button
                  type="button"
                  id="btn-subtype-goat"
                  className={`seg-btn ${profile.subtype === 'goat' ? 'active' : ''}`}
                  onClick={() => onSubtypeChange('goat')}
                >
                  Keçi
                </button>
              </div>
            </div>
          )}

          <div className="control-group">
            <span className="field-label">Yetiştirme Amacı</span>
            <div className="segmented" role="group" aria-label="Yetiştirme amacı">
              <button
                type="button"
                id="btn-purpose-dairy"
                className={`seg-btn ${profile.purpose === 'dairy' ? 'active' : ''}`}
                onClick={() => onPurposeChange('dairy')}
              >
                {profile.species === 'cattle' ? 'Süt / Dişi' : 'Süt / Damızlık'}
              </button>
              <button
                type="button"
                id="btn-purpose-beef"
                className={`seg-btn ${profile.purpose === 'beef' ? 'active' : ''}`}
                onClick={() => onPurposeChange('beef')}
              >
                Besilik Erkek
              </button>
            </div>
          </div>
        </div>

        <div className="field-label" style={{ marginBottom: 8 }}>
          Fizyolojik Dönem Seçin
        </div>
        <div className="stage-grid" role="radiogroup" aria-label="Fizyolojik dönem">
          {availableStages.map((stage) => {
            const active = stage.id === profile.stageId;
            return (
              <button
                key={stage.id}
                type="button"
                id={`stage-${stage.id}`}
                role="radio"
                aria-checked={active}
                className={`stage-card ${active ? 'active' : ''}`}
                onClick={() => onStageChange(stage.id)}
              >
                <span className="stage-card-title">{stage.shortTitle}</span>
                <span className="stage-card-meta">
                  {stage.ageRange} · {stage.weightRange}
                </span>
              </button>
            );
          })}
        </div>

        <div className="params-grid">
          <label className="input-field">
            <span className="field-label">Canlı Ağırlık</span>
            <span className="input-wrap">
              <input
                type="number"
                id="input-body-weight"
                className="input-control has-unit mono"
                min={activeStage.minWeight}
                max={activeStage.maxWeight}
                step={profile.species === 'cattle' ? 5 : 1}
                value={profile.bodyWeightKg}
                onChange={(e) => onFieldChange('bodyWeightKg', parseNum(e.target.value, activeStage.defaults.bodyWeightKg))}
              />
              <span className="input-unit">kg</span>
            </span>
          </label>

          <label className="input-field">
            <span className="field-label">Sürü Baş Sayısı</span>
            <span className="input-wrap">
              <input
                type="number"
                id="input-head-count"
                className="input-control has-unit mono"
                min={1}
                max={5000}
                step={1}
                value={profile.headCount}
                onChange={(e) => onFieldChange('headCount', Math.max(1, Math.round(parseNum(e.target.value, 1))))}
              />
              <span className="input-unit">baş</span>
            </span>
          </label>

          {activeStage.fields.adg && (
            <label className="input-field">
              <span className="field-label">Hedef GCAA</span>
              <span className="input-wrap">
                <input
                  type="number"
                  id="input-adg"
                  className="input-control has-unit mono"
                  min={0}
                  max={activeStage.maxAdg ?? 2.2}
                  step={profile.species === 'cattle' ? 0.05 : 0.02}
                  value={profile.adgKg}
                  onChange={(e) => onFieldChange('adgKg', Math.max(0, parseNum(e.target.value, 0)))}
                />
                <span className="input-unit">kg/g</span>
              </span>
            </label>
          )}

          {activeStage.fields.milk && (
            <>
              <label className="input-field">
                <span className="field-label">Süt Verimi</span>
                <span className="input-wrap">
                  <input
                    type="number"
                    id="input-milk-yield"
                    className="input-control has-unit mono"
                    min={0}
                    max={activeStage.maxMilk ?? 65}
                    step={profile.species === 'cattle' ? 1 : 0.1}
                    value={profile.milkYieldKg}
                    onChange={(e) => onFieldChange('milkYieldKg', Math.max(0, parseNum(e.target.value, 0)))}
                  />
                  <span className="input-unit">kg/g</span>
                </span>
              </label>

              <label className="input-field">
                <span className="field-label">Süt Yağı</span>
                <span className="input-wrap">
                  <input
                    type="number"
                    id="input-milk-fat"
                    className="input-control has-unit mono"
                    min={2}
                    max={9.5}
                    step={0.1}
                    value={profile.milkFatPct}
                    onChange={(e) => onFieldChange('milkFatPct', parseNum(e.target.value, 3.7))}
                  />
                  <span className="input-unit">%</span>
                </span>
              </label>

              <label className="input-field">
                <span className="field-label">Süt Proteini</span>
                <span className="input-wrap">
                  <input
                    type="number"
                    id="input-milk-protein"
                    className="input-control has-unit mono"
                    min={2}
                    max={7.5}
                    step={0.1}
                    value={profile.milkProteinPct}
                    onChange={(e) => onFieldChange('milkProteinPct', parseNum(e.target.value, 3.2))}
                  />
                  <span className="input-unit">%</span>
                </span>
              </label>
            </>
          )}

          {activeStage.fields.dim && (
            <label className="input-field">
              <span className="field-label">Laktasyon Günü</span>
              <span className="input-wrap">
                <input
                  type="number"
                  id="input-dim"
                  className="input-control has-unit mono"
                  min={1}
                  max={450}
                  step={5}
                  value={profile.dimDays}
                  onChange={(e) => onFieldChange('dimDays', Math.max(1, parseNum(e.target.value, 60)))}
                />
                <span className="input-unit">gün</span>
              </span>
            </label>
          )}

          {activeStage.fields.gestation && (
            <label className="input-field">
              <span className="field-label">Gebelik Günü</span>
              <span className="input-wrap">
                <input
                  type="number"
                  id="input-gestation"
                  className="input-control has-unit mono"
                  min={0}
                  max={activeStage.maxGestation ?? 280}
                  step={5}
                  value={profile.gestationDays}
                  onChange={(e) => onFieldChange('gestationDays', Math.max(0, parseNum(e.target.value, 0)))}
                />
                <span className="input-unit">gün</span>
              </span>
            </label>
          )}

          {activeStage.fields.litterSize && (
            <label className="input-field">
              <span className="field-label">Yavru Sayısı</span>
              <select
                id="select-litter-size"
                className="input-control"
                value={profile.litterSize}
                onChange={(e) => onFieldChange('litterSize', Number(e.target.value) as 1 | 2 | 3)}
              >
                <option value={1}>Tekiz (1)</option>
                <option value={2}>İkiz (2)</option>
                <option value={3}>Üçüz (3+)</option>
              </select>
            </label>
          )}

          {activeStage.fields.flushing && (
            <label className="toggle-line">
              <input
                type="checkbox"
                id="check-flushing"
                checked={profile.flushingEnabled}
                onChange={(e) => onFieldChange('flushingEnabled', e.target.checked)}
              />
              <span>Aşım öncesi flushing uygula (+%25)</span>
            </label>
          )}
        </div>

        <div className="stage-tip-box">
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>{activeStage.title}:</strong> {activeStage.summary} {activeStage.clinicalTip}
          </div>
        </div>
      </div>
    </section>
  );
}
