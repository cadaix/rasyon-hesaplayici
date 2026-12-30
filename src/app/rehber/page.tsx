import Link from 'next/link';
import { createDefaultProfile, STAGES } from '@/data/stages';
import { calculateNutrientTargets } from '@/lib/requirements';
import { ArrowRight } from 'lucide-react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Dönemsel Besleme Rehberi — RasyonPro',
  description:
    'Büyükbaş (buzağı, düve, gebe, laktasyon, kuru dönem, besi) ve küçükbaş (kuzu, oğlak, gebe, sağım, flushing, besi) için NRC tabanlı günlük besin ihtiyaç tablosu.',
};

interface GuideGroup {
  id: string;
  title: string;
  subtitle: string;
  species: 'cattle' | 'small_ruminant';
  purpose: 'dairy' | 'beef';
}

const GROUPS: GuideGroup[] = [
  {
    id: 'cattle-dairy',
    title: 'Büyükbaş — Süt & Dişi Sürü (Buzağı → Kuru Dönem)',
    subtitle: 'NRC 2001 standartlarına göre örnek canlı ağırlık ve verim düzeylerinde günlük hedefler.',
    species: 'cattle',
    purpose: 'dairy',
  },
  {
    id: 'cattle-beef',
    title: 'Büyükbaş — Besilik Erkek Sığır',
    subtitle: 'NRC 2016 standartlarına göre besi alıştırma, geliştirme ve bitirme dönemleri.',
    species: 'cattle',
    purpose: 'beef',
  },
  {
    id: 'sr-dairy',
    title: 'Küçükbaş — Süt & Damızlık Dişi (Koyun)',
    subtitle: 'NRC 2007 standartlarına göre kuzu, toklu, erken/geç gebelik, sağım ve flushing dönemleri.',
    species: 'small_ruminant',
    purpose: 'dairy',
  },
  {
    id: 'sr-beef',
    title: 'Küçükbaş — Besilik Erkek (Kuzu, Toklu & Koç)',
    subtitle: 'NRC 2007 standartlarına göre hızlı besi ve idrar taşı (ürolitiazis) önleyici mineral dengesi.',
    species: 'small_ruminant',
    purpose: 'beef',
  },
];

export default function FeedingGuidePage() {
  return (
    <div className="container">
      <div className="page-hero">
        <div>
          <h1 className="page-title">Dönemsel Besleme Rehberi</h1>
          <p className="page-subtitle">
            Büyükbaş ve küçükbaş hayvanların buzağı/kuzu döneminden düve, gebelik, doğum sonrası sağım ve kuruya çıkma
            aşamalarına kadar tüm fizyolojik ihtiyaçları ve kritik sağlık uyarıları.
          </p>
        </div>
        <div className="hero-actions">
          <Link href="/" className="btn btn-primary">
            Rasyon Hazırlamaya Git
            <ArrowRight size={16} />
          </Link>
        </div>
      </div>

      {GROUPS.map((group) => {
        const stages = STAGES.filter(
          (s) => s.species === group.species && s.purpose === group.purpose
        );
        return (
          <section key={group.id} className="guide-section">
            <div className="guide-section-head">
              <div>
                <h2 className="guide-section-title">{group.title}</h2>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                  {group.subtitle}
                </p>
              </div>
            </div>

            <div className="guide-cards-grid">
              {stages.map((stage) => {
                const sampleProfile = createDefaultProfile(stage.id);
                const t = calculateNutrientTargets(sampleProfile);
                return (
                  <article key={stage.id} className="guide-stage-card">
                    <div className="guide-stage-top">
                      <div>
                        <h3 className="guide-stage-title">{stage.title}</h3>
                        <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2 }}>
                          Örnek: {sampleProfile.bodyWeightKg} kg
                          {sampleProfile.milkYieldKg > 0 ? ` · ${sampleProfile.milkYieldKg} kg süt` : ''}
                          {sampleProfile.adgKg > 0 ? ` · ${sampleProfile.adgKg} kg/g GCAA` : ''}
                          {stage.id === 'sr_preg_late' ? ' · İkiz' : ''}
                        </p>
                      </div>
                      <span className="guide-age-badge">{stage.ageRange}</span>
                    </div>

                    <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                      {stage.summary}
                    </p>

                    <div className="guide-metrics">
                      <div className="guide-metric">
                        <div className="guide-metric-k">KM Alımı</div>
                        <div className="guide-metric-v">{t.dmiTargetKg.toFixed(2)} kg</div>
                      </div>
                      <div className="guide-metric">
                        <div className="guide-metric-k">{t.energyBasis} Enerji</div>
                        <div className="guide-metric-v">{t.energyTargetMcal.toFixed(2)} Mcal</div>
                      </div>
                      <div className="guide-metric">
                        <div className="guide-metric-k">Ham Protein</div>
                        <div className="guide-metric-v">%{t.cpTargetPct.toFixed(1)}</div>
                      </div>
                      <div className="guide-metric">
                        <div className="guide-metric-k">Kaba Oranı</div>
                        <div className="guide-metric-v">%{t.forageMinPct}–{t.forageMaxPct}</div>
                      </div>
                      <div className="guide-metric">
                        <div className="guide-metric-k">Min NDF</div>
                        <div className="guide-metric-v">%{t.ndfMinPct}</div>
                      </div>
                      <div className="guide-metric">
                        <div className="guide-metric-k">Ca:P Min</div>
                        <div className="guide-metric-v">{t.caPRatioMin.toFixed(1)}:1</div>
                      </div>
                    </div>

                    <div className="guide-tip">
                      <strong style={{ color: 'var(--accent)' }}>Kritik Not:</strong> {stage.clinicalTip}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
