'use client';

import { getStageById } from '@/data/stages';
import { downloadRationCsv } from '@/lib/export';
import { AnimalProfile, NutrientTargets, RationAnalysis } from '@/types/ration';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Download,
  FolderOpen,
  Info,
  Printer,
  ShieldAlert,
} from 'lucide-react';

interface RationAnalysisPanelProps {
  profile: AnimalProfile;
  targets: NutrientTargets;
  analysis: RationAnalysis;
  savedCount: number;
  onSaveRation: () => void;
  onOpenSaved: () => void;
}

function getBarTone(pct: number, minOk = 92, maxOk = 114): 'ok' | 'warn' | 'danger' {
  if (pct >= minOk && pct <= maxOk) return 'ok';
  if (pct < minOk - 12 || pct > maxOk + 18) return 'danger';
  return 'warn';
}

export default function RationAnalysisPanel({
  profile,
  targets,
  analysis,
  savedCount,
  onSaveRation,
  onOpenSaved,
}: RationAnalysisPanelProps) {
  const stage = getStageById(profile.stageId);
  const head = Math.max(1, profile.headCount || 1);

  const scoreTone =
    analysis.totalDmKg <= 0.01
      ? 'empty'
      : analysis.score >= 85
        ? 'ok'
        : analysis.score >= 65
          ? 'warn'
          : 'danger';

  const ndfTone =
    analysis.totalDmKg <= 0.01
      ? 'info'
      : analysis.ndfPctDm >= targets.ndfMinPct && analysis.ndfPctDm <= targets.ndfMaxPct + 4
        ? 'ok'
        : analysis.ndfPctDm < targets.ndfMinPct - 2
          ? 'danger'
          : 'warn';

  const starchTone =
    analysis.totalDmKg <= 0.01
      ? 'info'
      : analysis.starchPctDm <= targets.starchMaxPct
        ? 'ok'
        : analysis.starchPctDm <= targets.starchMaxPct + 4
          ? 'warn'
          : 'danger';

  const renderAlertIcon = (severity: string) => {
    if (severity === 'critical') return <ShieldAlert size={15} style={{ flexShrink: 0, marginTop: 2 }} />;
    if (severity === 'warning') return <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />;
    if (severity === 'ok') return <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 2 }} />;
    return <Info size={15} style={{ flexShrink: 0, marginTop: 2 }} />;
  };

  return (
    <aside className="workbench-right" aria-label="Canlı Rasyon Analizi ve TMR Özeti">
      {/* Yazdırma Modu Başlığı */}
      <div className="print-only-header">
        <h2>RasyonPro — Günlük Rasyon &amp; TMR Karışım Fişi</h2>
        <p>
          Tür: {profile.species === 'cattle' ? 'Büyükbaş' : profile.subtype === 'goat' ? 'Küçükbaş (Keçi)' : 'Küçükbaş (Koyun)'} ·
          Dönem: {stage.title} · Canlı Ağırlık: {profile.bodyWeightKg} kg · Sürü: {head} baş
          {profile.milkYieldKg > 0 ? ` · Süt: ${profile.milkYieldKg} kg/gün` : ''}
          {profile.adgKg > 0 ? ` · Hedef GCAA: ${profile.adgKg} kg/gün` : ''}
        </p>
      </div>

      <div className="card">
        {/* Skor & Maliyet Başlığı */}
        <div className="score-header">
          <div className="score-badge-wrap">
            <div className={`score-circle ${scoreTone}`}>
              <span className="score-num">{analysis.totalDmKg > 0.01 ? analysis.score : '—'}</span>
              <span className="score-den">/100</span>
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.95rem', lineHeight: 1.2 }}>
                {analysis.totalDmKg <= 0.01
                  ? 'Rasyon Bekleniyor'
                  : analysis.score >= 88
                    ? 'Dengeli Rasyon'
                    : analysis.score >= 70
                      ? 'Geliştirilebilir'
                      : 'Dengesiz Rasyon'}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                {stage.shortTitle} · {profile.bodyWeightKg} kg
              </div>
            </div>
          </div>

          <div className="cost-box">
            <div className="cost-main">
              {analysis.costPerHeadDay.toFixed(2)} <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>₺</span>
            </div>
            <div className="cost-sub">baş / gün</div>
          </div>
        </div>

        <div className="card-body">
          {/* Mini KPI Kartları */}
          <div className="kpi-mini-grid">
            <div className="kpi-mini">
              <div className="kpi-mini-label">Toplam Taze</div>
              <div className="kpi-mini-val">{analysis.totalAsFedKg.toFixed(2)} kg</div>
            </div>
            <div className="kpi-mini">
              <div className="kpi-mini-label">Sürü Günlük</div>
              <div className="kpi-mini-val">
                {Math.round(analysis.costPerHerdDay).toLocaleString('tr-TR')} ₺
              </div>
            </div>
            <div className="kpi-mini">
              <div className="kpi-mini-label">
                {analysis.costPerKgMilk !== null
                  ? '1 kg Süt Yem'
                  : analysis.costPerKgGain !== null
                    ? '1 kg Et/Artış'
                    : '1 kg KM Maliyet'}
              </div>
              <div className="kpi-mini-val">
                {analysis.costPerKgMilk !== null
                  ? `${analysis.costPerKgMilk.toFixed(2)} ₺`
                  : analysis.costPerKgGain !== null
                    ? `${analysis.costPerKgGain.toFixed(2)} ₺`
                    : `${analysis.costPerKgDm.toFixed(2)} ₺`}
              </div>
            </div>
          </div>

          {/* Kaba : Kesif Yem Dengesi */}
          <div className="ratio-box">
            <div className="ratio-top">
              <span>Kaba : Kesif Oranı (KM)</span>
              <span className="mono">
                {analysis.foragePctDm.toFixed(0)} : {analysis.concentratePctDm.toFixed(0)}
              </span>
            </div>
            <div className="ratio-bar">
              <div className="ratio-seg-forage" style={{ width: `${Math.min(100, analysis.foragePctDm)}%` }} />
              <div className="ratio-seg-conc" style={{ width: `${Math.min(100, analysis.concentratePctDm)}%` }} />
            </div>
            <div className="ratio-legend">
              <span>● Kaba (hedef %{targets.forageMinPct}–{targets.forageMaxPct})</span>
              <span>● Kesif / Konsantre</span>
            </div>
          </div>

          {/* Besin Denge Çubukları */}
          <div className="bars-list">
            <div className="bar-item">
              <div className="bar-top">
                <span className="bar-label">Kuru Madde (KM)</span>
                <span className="bar-values">
                  <strong>{analysis.totalDmKg.toFixed(2)}</strong> / {targets.dmiTargetKg.toFixed(2)} kg (%{analysis.coverage.dmi.toFixed(0)})
                </span>
              </div>
              <div className="bar-track">
                <div
                  className={`bar-fill ${analysis.totalDmKg > 0 ? getBarTone(analysis.coverage.dmi, 90, 114) : 'info'}`}
                  style={{ width: `${Math.min(100, analysis.coverage.dmi)}%` }}
                />
              </div>
            </div>

            <div className="bar-item">
              <div className="bar-top">
                <span className="bar-label">
                  {targets.energyBasis === 'NEL' ? 'Net Enerji (NEL)' : 'Metabolik Enerji (ME)'}
                </span>
                <span className="bar-values">
                  <strong>{analysis.primaryEnergyMcal.toFixed(2)}</strong> / {targets.energyTargetMcal.toFixed(2)} Mcal (%{analysis.coverage.energy.toFixed(0)})
                </span>
              </div>
              <div className="bar-track">
                <div
                  className={`bar-fill ${analysis.totalDmKg > 0 ? getBarTone(analysis.coverage.energy, 94, 112) : 'info'}`}
                  style={{ width: `${Math.min(100, analysis.coverage.energy)}%` }}
                />
              </div>
            </div>

            <div className="bar-item">
              <div className="bar-top">
                <span className="bar-label">Ham Protein (HP)</span>
                <span className="bar-values">
                  <strong>{analysis.totalCpG.toFixed(0)}</strong> / {targets.cpTargetG.toFixed(0)} g (%{analysis.cpPctDm.toFixed(1)} KM)
                </span>
              </div>
              <div className="bar-track">
                <div
                  className={`bar-fill ${analysis.totalDmKg > 0 ? getBarTone(analysis.coverage.cp, 94, 118) : 'info'}`}
                  style={{ width: `${Math.min(100, analysis.coverage.cp)}%` }}
                />
              </div>
            </div>

            <div className="bar-item">
              <div className="bar-top">
                <span className="bar-label">NDF (Etkin Lif)</span>
                <span className="bar-values">
                  <strong>%{analysis.ndfPctDm.toFixed(1)}</strong> / min %{targets.ndfMinPct}
                </span>
              </div>
              <div className="bar-track">
                <div
                  className={`bar-fill ${ndfTone}`}
                  style={{ width: `${Math.min(100, (analysis.ndfPctDm / Math.max(1, targets.ndfMaxPct)) * 100)}%` }}
                />
              </div>
            </div>

            <div className="bar-item">
              <div className="bar-top">
                <span className="bar-label">Nişasta (Asidoz Kontrol)</span>
                <span className="bar-values">
                  <strong>%{analysis.starchPctDm.toFixed(1)}</strong> / maks %{targets.starchMaxPct}
                </span>
              </div>
              <div className="bar-track">
                <div
                  className={`bar-fill ${starchTone}`}
                  style={{ width: `${Math.min(100, (analysis.starchPctDm / Math.max(1, targets.starchMaxPct)) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Mineral Özeti */}
          <div className="mineral-strip">
            <div className="mineral-chip">
              <div className="mineral-chip-label">Ca (g)</div>
              <div className="mineral-chip-val">{analysis.caG.toFixed(1)}</div>
            </div>
            <div className="mineral-chip">
              <div className="mineral-chip-label">P (g)</div>
              <div className="mineral-chip-val">{analysis.pG.toFixed(1)}</div>
            </div>
            <div className="mineral-chip">
              <div className="mineral-chip-label">Ca:P</div>
              <div
                className="mineral-chip-val"
                style={{
                  color:
                    analysis.pG > 0 && analysis.caPRatio < targets.caPRatioMin
                      ? 'var(--danger)'
                      : 'var(--ok)',
                }}
              >
                {analysis.pG > 0 ? analysis.caPRatio.toFixed(2) : '—'}
              </div>
            </div>
            <div className="mineral-chip">
              <div className="mineral-chip-label">K (% KM)</div>
              <div
                className="mineral-chip-val"
                style={{
                  color: stage.isDryCow && analysis.kPctDm > 1.5 ? 'var(--danger)' : 'var(--text-primary)',
                }}
              >
                {analysis.kPctDm.toFixed(2)}
              </div>
            </div>
          </div>

          {/* Sağlık & Rumen Uyarıları */}
          <div className="alerts-stack">
            {analysis.alerts.map((alert) => (
              <div key={alert.id} className={`alert-item ${alert.severity}`}>
                {renderAlertIcon(alert.severity)}
                <div>
                  <div className="alert-title">{alert.title}</div>
                  <div>{alert.message}</div>
                  {alert.suggestion && <div className="alert-suggestion">→ {alert.suggestion}</div>}
                </div>
              </div>
            ))}
          </div>

          {/* Sürü TMR Karışım Tablosu */}
          {analysis.lines.length > 0 && (
            <div className="tmr-section">
              <div className="tmr-heading">
                <span>Günlük Sürü TMR Listesi ({head} baş)</span>
                <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                  KM %{analysis.dryMatterPct.toFixed(0)}
                </span>
              </div>
              <div className="table-scroll">
                <table className="data-table" style={{ fontSize: '0.78rem' }}>
                  <thead>
                    <tr>
                      <th>Yem</th>
                      <th className="num">Baş (kg)</th>
                      <th className="num">Sürü (kg)</th>
                      <th className="num">₺/gün</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analysis.lines.map((line) => (
                      <tr key={line.feed.id}>
                        <td style={{ fontWeight: 600 }}>{line.feed.shortName}</td>
                        <td className="num mono">{line.amountAsFed.toFixed(line.feed.category === 'mineral' ? 3 : 2)}</td>
                        <td className="num mono" style={{ fontWeight: 700, color: 'var(--primary)' }}>
                          {(line.amountAsFed * head).toFixed(1)}
                        </td>
                        <td className="num mono">{line.costTl.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Kaydet / Dışa Aktar / Yazdır */}
          <div className="panel-actions">
            <button type="button" id="btn-save-ration" className="btn btn-primary btn-sm" onClick={onSaveRation}>
              <Bookmark size={14} />
              Rasyonu Kaydet
            </button>
            <button type="button" id="btn-open-saved" className="btn btn-secondary btn-sm" onClick={onOpenSaved}>
              <FolderOpen size={14} />
              Kayıtlılar ({savedCount})
            </button>
            <button
              type="button"
              id="btn-export-csv"
              className="btn btn-secondary btn-sm"
              disabled={analysis.lines.length === 0}
              onClick={() => downloadRationCsv(profile, targets, analysis)}
            >
              <Download size={14} />
              CSV İndir
            </button>
            <button
              type="button"
              id="btn-print-tmr"
              className="btn btn-secondary btn-sm"
              disabled={analysis.lines.length === 0}
              onClick={() => window.print()}
            >
              <Printer size={14} />
              TMR Fişi Yazdır
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
