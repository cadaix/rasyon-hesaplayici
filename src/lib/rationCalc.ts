import { getStageById } from '@/data/stages';
import {
  AnimalProfile,
  FeedItem,
  FeedSelection,
  NutrientTargets,
  RationAlert,
  RationAnalysis,
  RationLineAnalysis,
} from '@/types/ration';

function pct(actual: number, target: number): number {
  if (target <= 0) return 100;
  return (actual / target) * 100;
}

export function analyzeRation(
  profile: AnimalProfile,
  targets: NutrientTargets,
  feeds: FeedItem[],
  selections: FeedSelection[]
): RationAnalysis {
  const stage = getStageById(profile.stageId);
  const feedMap = new Map(feeds.map((f) => [f.id, f]));

  const rawLines: Omit<RationLineAnalysis, 'dmSharePct' | 'asFedSharePct'>[] = [];

  let totalAsFedKg = 0;
  let totalDmKg = 0;
  let forageDmKg = 0;
  let totalMeMcal = 0;
  let totalNelMcal = 0;
  let totalCpG = 0;
  let ndfKg = 0;
  let adfKg = 0;
  let starchKg = 0;
  let caG = 0;
  let pG = 0;
  let mgG = 0;
  let kG = 0;
  let naG = 0;
  let costPerHeadDay = 0;
  let cottonDmKg = 0;
  let wheatDmKg = 0;
  let molassesDmKg = 0;

  for (const sel of selections) {
    if (!sel.enabled || sel.amountAsFed <= 0) continue;
    const feed = feedMap.get(sel.feedId);
    if (!feed) continue;

    const amountAsFed = sel.amountAsFed;
    const amountDm = amountAsFed * (feed.dmPct / 100);
    const costTl = amountAsFed * feed.pricePerKgAsFed;
    const meMcal = amountDm * feed.meMcalPerKgDm;
    const nelMcal = amountDm * feed.nelMcalPerKgDm;
    const cpG = amountDm * feed.cpPct * 10; // % * 10 = g/kg
    const lineCaG = amountDm * feed.caPct * 10;
    const linePG = amountDm * feed.pPct * 10;

    totalAsFedKg += amountAsFed;
    totalDmKg += amountDm;
    if (feed.category === 'forage') forageDmKg += amountDm;
    totalMeMcal += meMcal;
    totalNelMcal += nelMcal;
    totalCpG += cpG;
    ndfKg += amountDm * (feed.ndfPct / 100);
    adfKg += amountDm * (feed.adfPct / 100);
    starchKg += amountDm * (feed.starchPct / 100);
    caG += lineCaG;
    pG += linePG;
    mgG += amountDm * feed.mgPct * 10;
    kG += amountDm * feed.kPct * 10;
    naG += amountDm * feed.naPct * 10;
    costPerHeadDay += costTl;

    if (feed.id === 'pamuk_kuspesi' || feed.id === 'pamuk_tohumu') {
      cottonDmKg += amountDm;
    }
    if (feed.id === 'bugday') wheatDmKg += amountDm;
    if (feed.id === 'melas') molassesDmKg += amountDm;

    rawLines.push({
      feed,
      amountAsFed,
      amountDm,
      costTl,
      meMcal,
      nelMcal,
      cpG,
      caG: lineCaG,
      pG: linePG,
    });
  }

  const lines: RationLineAnalysis[] = rawLines
    .map((line) => ({
      ...line,
      dmSharePct: totalDmKg > 0 ? (line.amountDm / totalDmKg) * 100 : 0,
      asFedSharePct: totalAsFedKg > 0 ? (line.amountAsFed / totalAsFedKg) * 100 : 0,
    }))
    .sort((a, b) => b.amountDm - a.amountDm);

  const dryMatterPct = totalAsFedKg > 0 ? (totalDmKg / totalAsFedKg) * 100 : 0;
  const dmiPctBodyWeight = profile.bodyWeightKg > 0 ? (totalDmKg / profile.bodyWeightKg) * 100 : 0;
  const foragePctDm = totalDmKg > 0 ? (forageDmKg / totalDmKg) * 100 : 0;
  const concentratePctDm = totalDmKg > 0 ? 100 - foragePctDm : 0;
  const cpPctDm = totalDmKg > 0 ? totalCpG / (totalDmKg * 10) : 0;
  const ndfPctDm = totalDmKg > 0 ? (ndfKg / totalDmKg) * 100 : 0;
  const adfPctDm = totalDmKg > 0 ? (adfKg / totalDmKg) * 100 : 0;
  const starchPctDm = totalDmKg > 0 ? (starchKg / totalDmKg) * 100 : 0;
  const caPctDm = totalDmKg > 0 ? caG / (totalDmKg * 10) : 0;
  const pPctDm = totalDmKg > 0 ? pG / (totalDmKg * 10) : 0;
  const mgPctDm = totalDmKg > 0 ? mgG / (totalDmKg * 10) : 0;
  const kPctDm = totalDmKg > 0 ? kG / (totalDmKg * 10) : 0;
  const naPctDm = totalDmKg > 0 ? naG / (totalDmKg * 10) : 0;
  const caPRatio = pG > 0 ? caG / pG : 0;

  const primaryEnergyMcal = targets.energyBasis === 'NEL' ? totalNelMcal : totalMeMcal;
  const costPerHerdDay = costPerHeadDay * Math.max(1, profile.headCount || 1);
  const costPerKgDm = totalDmKg > 0 ? costPerHeadDay / totalDmKg : 0;
  const costPerKgMilk = profile.milkYieldKg > 0 ? costPerHeadDay / profile.milkYieldKg : null;
  const costPerKgGain = profile.adgKg > 0 ? costPerHeadDay / profile.adgKg : null;

  const coverage = {
    dmi: pct(totalDmKg, targets.dmiTargetKg),
    energy: pct(primaryEnergyMcal, targets.energyTargetMcal),
    cp: pct(totalCpG, targets.cpTargetG),
    ndf: pct(ndfPctDm, targets.ndfMinPct),
    ca: pct(caG, targets.caTargetG),
    p: pct(pG, targets.pTargetG),
  };

  // ── Metabolik Sağlık & Rumen Uyarı Motoru ──
  const alerts: RationAlert[] = [];

  if (totalDmKg <= 0.01) {
    alerts.push({
      id: 'empty',
      severity: 'info',
      title: 'Rasyon Henüz Boş',
      message: 'Eldeki yemleri işaretleyip miktar girin veya "En İyi Rasyonu Oluştur" butonuna basın.',
    });
  } else {
    // 1. Kuru Madde Tüketimi
    if (coverage.dmi < 85) {
      alerts.push({
        id: 'dmi_low',
        severity: 'warning',
        title: 'Düşük Kuru Madde Alımı',
        message: `Toplam KM tüketimi hedefin %${coverage.dmi.toFixed(0)}'inde (${totalDmKg.toFixed(2)} / ${targets.dmiTargetKg.toFixed(2)} kg).`,
        suggestion: 'Hayvanlar yeterli besin alamayabilir; kaba veya karma yem miktarını artırın.',
      });
    } else if (coverage.dmi > 118) {
      alerts.push({
        id: 'dmi_high',
        severity: 'warning',
        title: 'Yüksek Kuru Madde Yükü',
        message: `Toplam KM tüketimi hedefin %${coverage.dmi.toFixed(0)}'inde (${totalDmKg.toFixed(2)} kg).`,
        suggestion: 'Hayvan bu miktarı tüketemeyebilir; daha yoğun enerjili yemlere geçip toplam miktarı düşürün.',
      });
    }

    // 2. Enerji Dengesi
    if (coverage.energy < 88) {
      if (profile.stageId === 'sr_preg_late') {
        alerts.push({
          id: 'toxemia_risk',
          severity: 'critical',
          title: 'Gebelik Toksemisi Riski!',
          message: `Geç gebelik enerjisi hedefin yalnızca %${coverage.energy.toFixed(0)}'ini karşılıyor.`,
          suggestion: 'Doğum öncesi ciddi metabolik risk oluşabilir. Arpa veya mısır ekleyerek enerji yoğunluğunu artırın.',
        });
      } else if (profile.stageId === 'cattle_lact_early') {
        alerts.push({
          id: 'ketosis_risk',
          severity: 'critical',
          title: 'Negatif Enerji Dengesi / Ketozis Riski',
          message: `NEL enerjisi hedefin %${coverage.energy.toFixed(0)}'inde (${primaryEnergyMcal.toFixed(1)} / ${targets.energyTargetMcal.toFixed(1)} Mcal).`,
          suggestion: 'Süt veriminde düşüş ve ketozis yaşanabilir. Mısır, mısır silajı veya pamuk tohumu artırın.',
        });
      } else {
        alerts.push({
          id: 'energy_low',
          severity: 'warning',
          title: 'Enerji Yetersiz',
          message: `${targets.energyBasis} enerjisi hedefin %${coverage.energy.toFixed(0)}'inde.`,
          suggestion: 'Tahıl (arpa/mısır), mısır silajı veya fabrikasyon yem oranını artırın.',
        });
      }
    } else if (coverage.energy > 120) {
      alerts.push({
        id: 'energy_high',
        severity: 'warning',
        title: 'Enerji Fazlalığı / Yağlanma Riski',
        message: `${targets.energyBasis} enerjisi hedefin %${coverage.energy.toFixed(0)}'ine ulaştı.`,
        suggestion: stage.isDryCow
          ? 'Kuru dönem yağlanması güç doğuma ve ketozise yol açar; saman/çayır otu artırın.'
          : 'Gereksiz maliyet ve kondisyon artışı için tahıl oranını düşürün.',
      });
    }

    // 3. Ham Protein
    if (coverage.cp < 90) {
      alerts.push({
        id: 'cp_low',
        severity: 'warning',
        title: 'Ham Protein Eksikliği',
        message: `Protein hedefin %${coverage.cp.toFixed(0)}'ini karşılıyor (${cpPctDm.toFixed(1)}% KM / hedef ${targets.cpTargetPct.toFixed(1)}%).`,
        suggestion: 'Soya, ayçiçek, kanola küspesi veya kaliteli yonca ekleyin.',
      });
    } else if (coverage.cp > 125) {
      alerts.push({
        id: 'cp_high',
        severity: 'info',
        title: 'Yüksek Protein (Ekonomik Kayıp)',
        message: `Protein hedefin %${coverage.cp.toFixed(0)}'inde (${cpPctDm.toFixed(1)}% KM).`,
        suggestion: 'Fazla azot idrarla atılır ve yem maliyetini gereksiz yükseltir; küspe miktarını azaltabilirsiniz.',
      });
    }

    // 4. Asidoz & Lif Riski
    if (ndfPctDm < targets.ndfMinPct - 2 || starchPctDm > targets.starchMaxPct + 4 || foragePctDm < targets.forageMinPct - 5) {
      alerts.push({
        id: 'acidosis_risk',
        severity: 'critical',
        title: 'Rumen Asidozu Riski!',
        message: `NDF %${ndfPctDm.toFixed(1)} (min %${targets.ndfMinPct}), Nişasta %${starchPctDm.toFixed(1)} (maks %${targets.starchMaxPct}), Kaba %${foragePctDm.toFixed(0)}.`,
        suggestion: 'Saman/yonca/çayır otu artırın, tahıl oranını düşürün ve rasyona sodyum bikarbonat (soda) ekleyin.',
      });
    } else if (ndfPctDm < targets.ndfMinPct || starchPctDm > targets.starchMaxPct) {
      alerts.push({
        id: 'acidosis_warn',
        severity: 'warning',
        title: 'Lif / Nişasta Dengesi Sınırda',
        message: `NDF %${ndfPctDm.toFixed(1)} (hedef min %${targets.ndfMinPct}), Nişasta %${starchPctDm.toFixed(1)} (maks %${targets.starchMaxPct}).`,
        suggestion: 'Kaba yem kalitesini veya miktarını hafifçe artırmak rumen sağlığını korur.',
      });
    }

    // 5. Kalsiyum / Fosfor ve İdrar Taşı
    if (stage.isMaleOrRiskUrolithiasis && pG > 0 && caPRatio < 2.0) {
      alerts.push({
        id: 'urolithiasis',
        severity: caPRatio < 1.4 ? 'critical' : 'warning',
        title: 'İdrar Taşı (Ürolitiazis) Riski',
        message: `Ca:P oranı ${caPRatio.toFixed(2)}:1 — erkek besi ve küçükbaşlarda en az 2.0:1 olmalıdır.`,
        suggestion: 'Rasyona Mermer Tozu (CaCO₃) veya yonca ekleyerek kalsiyum oranını yükseltin.',
      });
    } else if (pG > 0 && caPRatio < 1.2) {
      alerts.push({
        id: 'cap_low',
        severity: 'warning',
        title: 'Ca:P Oranı Düşük',
        message: `Ca:P oranı ${caPRatio.toFixed(2)}:1 (önerilen en az ${targets.caPRatioMin}:1).`,
        suggestion: 'Mermer tozu veya yonca ilavesi ile kemik/metabolizma dengesini düzeltin.',
      });
    }
    if (coverage.ca < 85 || coverage.p < 85) {
      alerts.push({
        id: 'mineral_low',
        severity: 'warning',
        title: 'Kalsiyum / Fosfor Açığı',
        message: `Ca %${coverage.ca.toFixed(0)} · P %${coverage.p.toFixed(0)} karşılanıyor.`,
        suggestion: 'Ca açığı için Mermer Tozu, P açığı için DCP (Dikalsiyum Fosfat) kullanabilirsiniz.',
      });
    }

    // 6. Kuru Dönem Süt Humması (Hipokalsemi) Riski
    if (stage.isDryCow && (kPctDm > 1.55 || caPctDm > 0.78)) {
      alerts.push({
        id: 'milk_fever',
        severity: 'critical',
        title: 'Süt Humması (Hipokalsemi) Riski',
        message: `Kuru dönem rasyonunda K: %${kPctDm.toFixed(2)} (maks %1.45), Ca: %${caPctDm.toFixed(2)}.`,
        suggestion: 'Yüksek potasyumlu yonca ve melası azaltıp saman/çayır otu oranını yükseltin.',
      });
    }

    // 7. Gossipol (Genç Hayvanlarda Pamuk)
    const cottonPct = (cottonDmKg / totalDmKg) * 100;
    if (stage.isYoung && cottonPct > 6) {
      alerts.push({
        id: 'gossypol',
        severity: 'warning',
        title: 'Gossipol Uyarısı (Genç Hayvan)',
        message: `Pamuk küspesi/tohumu toplamı %${cottonPct.toFixed(1)} KM (buzağı/kuzuda maks %5 önerilir).`,
        suggestion: 'Protein kaynağı olarak soya veya kanola küspesini tercih edin.',
      });
    }

    // 8. Yüksek Buğday & Melas
    const wheatPct = (wheatDmKg / totalDmKg) * 100;
    if (wheatPct > 25) {
      alerts.push({
        id: 'wheat_high',
        severity: 'warning',
        title: 'Yüksek Buğday Oranı',
        message: `Buğday %${wheatPct.toFixed(1)} KM seviyesinde; çok hızlı asit üretir.`,
        suggestion: 'Buğdayın bir kısmını mısır veya arpa ile değiştirin (%22 KM altı güvenlidir).',
      });
    }
    const molassesPct = (molassesDmKg / totalDmKg) * 100;
    if (molassesPct > (stage.isDryCow ? 3 : 8)) {
      alerts.push({
        id: 'molasses_high',
        severity: 'warning',
        title: 'Yüksek Melas Oranı',
        message: `Melas %${molassesPct.toFixed(1)} KM — yüksek potasyum ve ishal riski.`,
        suggestion: stage.isDryCow ? 'Kuru ineklerde melası %2 KM altında tutun.' : 'Melası %5–7 KM bandında tutun.',
      });
    }

    if (alerts.length === 0) {
      alerts.push({
        id: 'all_good',
        severity: 'ok',
        title: 'Dengeli ve Sağlıklı Rasyon',
        message: 'Enerji, protein, lif ve mineral değerleri hedef fizyolojik sınırlar içinde.',
      });
    }
  }

  // ── 0–100 Arası Kalite Skoru ──
  let score = 0;
  if (totalDmKg > 0.01) {
    let penalty = 0;
    // Enerji (30 puan ağırlık)
    penalty += Math.min(30, Math.abs(coverage.energy - 100) * 1.15);
    // Protein (25 puan)
    penalty += Math.min(25, Math.abs(coverage.cp - 100) * 0.95);
    // Kuru madde (15 puan)
    if (totalDmKg < targets.dmiMinKg) {
      penalty += Math.min(15, ((targets.dmiMinKg - totalDmKg) / targets.dmiMinKg) * 60);
    } else if (totalDmKg > targets.dmiMaxKg) {
      penalty += Math.min(15, ((totalDmKg - targets.dmiMaxKg) / targets.dmiMaxKg) * 60);
    }
    // Lif & Nişasta (18 puan)
    if (ndfPctDm < targets.ndfMinPct) penalty += Math.min(12, (targets.ndfMinPct - ndfPctDm) * 2.0);
    if (starchPctDm > targets.starchMaxPct) penalty += Math.min(10, (starchPctDm - targets.starchMaxPct) * 1.6);
    if (foragePctDm < targets.forageMinPct) penalty += Math.min(10, (targets.forageMinPct - foragePctDm) * 0.8);
    // Mineral (12 puan)
    if (coverage.ca < 95) penalty += Math.min(6, (95 - coverage.ca) * 0.25);
    if (coverage.p < 95) penalty += Math.min(6, (95 - coverage.p) * 0.25);
    if (pG > 0 && caPRatio < targets.caPRatioMin) {
      penalty += Math.min(8, (targets.caPRatioMin - caPRatio) * 10);
    }
    score = Math.round(Math.max(0, Math.min(100, 100 - penalty)));
  }

  return {
    lines,
    totalAsFedKg,
    totalDmKg,
    dryMatterPct,
    dmiPctBodyWeight,
    foragePctDm,
    concentratePctDm,
    totalMeMcal,
    totalNelMcal,
    primaryEnergyMcal,
    totalCpG,
    cpPctDm,
    ndfPctDm,
    adfPctDm,
    starchPctDm,
    caG,
    pG,
    caPctDm,
    pPctDm,
    caPRatio,
    mgPctDm,
    kPctDm,
    naPctDm,
    costPerHeadDay,
    costPerHerdDay,
    costPerKgDm,
    costPerKgMilk,
    costPerKgGain,
    score,
    alerts,
    coverage,
  };
}
