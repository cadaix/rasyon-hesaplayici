import { getStageById } from '@/data/stages';
import { analyzeRation } from '@/lib/rationCalc';
import { CanonicalLP, solveCanonicalLP } from '@/lib/simplex';
import {
  AnimalProfile,
  FeedItem,
  FeedSelection,
  NutrientTargets,
  OptimizationMode,
  OptimizationResult,
} from '@/types/ration';

interface RowSpec {
  coeffs: number[];
  rhs: number;
  kind: 'le' | 'ge';
  /** Elastik sapma cezası (hedef tutmadığında birim başına maliyet) */
  penalty: number;
}

/**
 * Verilen feed listesi ve kısıtlarla Elastik Hedef Programlama (Goal Programming) LP kurar.
 * Her kısıt başlangıçta x=0 noktasında garanti fizibil olan slack/sapma bazlı kanonik forma dönüşür:
 *   <= kısıtları: a^T x + s - d_plus = b    (s başlangıç bazında, d_plus ceza değişkeni)
 *   >= kısıtları: a^T x - s + d_minus = b   (d_minus başlangıç bazında, d_minus ceza değişkeni)
 * Tüm x_j >= 0, tüm d >= 0, tüm b >= 0.
 */
function buildAndSolveLP(
  feedCostsDm: number[],
  rows: RowSpec[]
): { x: number[]; iterations: number; optimal: boolean } {
  const nFeeds = feedCostsDm.length;
  const c: number[] = [...feedCostsDm];
  const basis: number[] = [];

  // İlk geçiş: her satır için eklenecek değişken sayısını belirle
  const extraVars: { sIdx: number; dIdx: number }[] = [];
  let cursor = nFeeds;

  for (const row of rows) {
    const sIdx = cursor++;
    c.push(0); // slack / surplus sıfır maliyetli
    const dIdx = cursor++;
    c.push(row.penalty); // sapma cezası
    extraVars.push({ sIdx, dIdx });
  }

  const totalVars = cursor;
  const A: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const { sIdx, dIdx } = extraVars[i];
    const fullRow = new Array<number>(totalVars).fill(0);
    for (let j = 0; j < nFeeds; j++) {
      fullRow[j] = row.coeffs[j];
    }

    if (row.kind === 'le') {
      // a^T x + s - d_plus = b  (b >= 0 => s = b başlangıç bazında)
      fullRow[sIdx] = 1;
      fullRow[dIdx] = -1;
      basis.push(sIdx);
    } else {
      // a^T x - s + d_minus = b (b >= 0 => d_minus = b başlangıç bazında)
      fullRow[sIdx] = -1;
      fullRow[dIdx] = 1;
      basis.push(dIdx);
    }

    A.push(fullRow);
    b.push(Math.max(0, row.rhs));
  }

  const lp: CanonicalLP = {
    numVars: totalVars,
    c,
    A,
    b,
    basis,
  };

  const sol = solveCanonicalLP(lp);
  return {
    x: sol.x.slice(0, nFeeds),
    iterations: sol.iterations,
    optimal: sol.optimal,
  };
}

function getFeedMaxPctDm(feed: FeedItem, isYoung: boolean, isDryCow: boolean): number {
  if (isDryCow && typeof feed.maxPctDmDry === 'number') {
    return feed.maxPctDmDry;
  }
  if (isYoung) {
    return feed.maxPctDmYoung;
  }
  return feed.maxPctDmGeneral;
}

export function optimizeRation(
  profile: AnimalProfile,
  targets: NutrientTargets,
  feeds: FeedItem[],
  selections: FeedSelection[],
  mode: OptimizationMode = 'cost'
): OptimizationResult {
  const stage = getStageById(profile.stageId);
  const feedMap = new Map(feeds.map((f) => [f.id, f]));
  const activeSelections = selections.filter((s) => s.enabled && feedMap.has(s.feedId));
  const activeFeeds = activeSelections.map((s) => feedMap.get(s.feedId)!);

  if (activeFeeds.length === 0) {
    const emptyAnalysis = analyzeRation(profile, targets, feeds, selections);
    return {
      success: false,
      statusMessage: 'Optimizasyon için en az 1 yem seçmelisiniz.',
      mode,
      amountsAsFed: {},
      analysis: emptyAnalysis,
      unmetNotes: ['Listeden elinizde bulunan yemleri işaretleyin.'],
      solverIterations: 0,
    };
  }

  const n = activeFeeds.length;
  // Ölçekleme faktörü: küçükbaşta KM ölçeğine, TL fiyat artışlarına karşı da ortalama yem KM fiyatına normalize edilir.
  const rawCostsDm = activeFeeds.map((f) => f.pricePerKgAsFed / (f.dmPct / 100));
  const avgCostDm = rawCostsDm.reduce((s, v) => s + v, 0) / Math.max(1, n);
  const priceNorm = Math.max(1.6, avgCostDm / 12);
  const dmiScale = Math.max(0.5, targets.dmiTargetKg);
  const costFactor = mode === 'cost' ? 1.0 : 0.12;
  const penScale = (mode === 'cost' ? 1.0 : 6.0) * dmiScale * priceNorm;

  // Karar değişkenleri: x_j = j. yemin günlük KM miktarı (kg DM)
  const feedCostsDm = rawCostsDm.map(
    (costDm) => costDm * costFactor + 0.001 // minik tie-breaker
  );

  const rows: RowSpec[] = [];

  // 1. Kuru madde alt ve üst sınırları
  rows.push({
    coeffs: activeFeeds.map(() => 1),
    rhs: targets.dmiMinKg,
    kind: 'ge',
    penalty: (120 / dmiScale) * penScale,
  });
  rows.push({
    coeffs: activeFeeds.map(() => 1),
    rhs: targets.dmiMaxKg,
    kind: 'le',
    penalty: (120 / dmiScale) * penScale,
  });

  // 2. Enerji (NEL veya ME) alt ve üst sınırları
  const energyVals = activeFeeds.map((f) =>
    targets.energyBasis === 'NEL' ? f.nelMcalPerKgDm : f.meMcalPerKgDm
  );
  const eScale = Math.max(0.5, targets.energyTargetMcal);
  rows.push({
    coeffs: energyVals,
    rhs: targets.energyTargetMcal * 0.99,
    kind: 'ge',
    penalty: (220 / eScale) * penScale,
  });
  rows.push({
    coeffs: energyVals,
    rhs: targets.energyTargetMcal * (stage.isDryCow ? 1.02 : 1.03),
    kind: 'le',
    penalty: ((stage.isDryCow ? 220 : 120) / eScale) * penScale,
  });

  // 3. Ham Protein (g/gün) alt ve üst sınırları (normalize: /100 => kg değil 100g)
  const cpVals = activeFeeds.map((f) => f.cpPct * 0.1); // 100g/kg KM
  const cpScale = Math.max(1, targets.cpTargetG / 100);
  rows.push({
    coeffs: cpVals,
    rhs: (targets.cpTargetG / 100) * 0.99,
    kind: 'ge',
    penalty: (190 / cpScale) * penScale,
  });
  rows.push({
    coeffs: cpVals,
    rhs: (targets.cpTargetG / 100) * 1.05,
    kind: 'le',
    penalty: (85 / cpScale) * penScale,
  });

  // 4. NDF alt ve üst sınırı (doğrusal oran kısıtı)
  rows.push({
    coeffs: activeFeeds.map((f) => (f.ndfPct - targets.ndfMinPct) / 100),
    rhs: 0,
    kind: 'ge',
    penalty: (155 / dmiScale) * penScale * 1.6,
  });
  rows.push({
    coeffs: activeFeeds.map((f) => (f.ndfPct - targets.ndfMaxPct) / 100),
    rhs: 0,
    kind: 'le',
    penalty: (80 / dmiScale) * penScale,
  });

  // 5. Nişasta üst sınırı
  rows.push({
    coeffs: activeFeeds.map((f) => (f.starchPct - targets.starchMaxPct) / 100),
    rhs: 0,
    kind: 'le',
    penalty: (140 / dmiScale) * penScale * 1.4,
  });

  // 6. Kaba yem oranı alt ve üst sınırı
  rows.push({
    coeffs: activeFeeds.map((f) => ((f.category === 'forage' ? 100 : 0) - targets.forageMinPct) / 100),
    rhs: 0,
    kind: 'ge',
    penalty: (125 / dmiScale) * penScale * 1.3,
  });
  rows.push({
    coeffs: activeFeeds.map((f) => ((f.category === 'forage' ? 100 : 0) - targets.forageMaxPct) / 100),
    rhs: 0,
    kind: 'le',
    penalty: (85 / dmiScale) * penScale,
  });

  // 7. Kalsiyum ve Fosfor (birim: 10g => pct olarak doğrudan eşit!)
  const caVals = activeFeeds.map((f) => f.caPct);
  const pVals = activeFeeds.map((f) => f.pPct);
  const caTargetUnit = targets.caTargetG / 10;
  const pTargetUnit = targets.pTargetG / 10;
  rows.push({
    coeffs: caVals,
    rhs: caTargetUnit * 0.98,
    kind: 'ge',
    penalty: (90 / Math.max(0.5, caTargetUnit)) * penScale,
  });
  rows.push({
    coeffs: caVals,
    rhs: caTargetUnit * (stage.isDryCow ? 1.25 : 1.85),
    kind: 'le',
    penalty: ((stage.isDryCow ? 130 : 25) / Math.max(0.5, caTargetUnit)) * penScale,
  });
  rows.push({
    coeffs: pVals,
    rhs: pTargetUnit * 0.98,
    kind: 'ge',
    penalty: (95 / Math.max(0.5, pTargetUnit)) * penScale,
  });
  // Ca:P oranı alt sınırı => sum((Ca - ratio * P) * x_j) >= 0
  rows.push({
    coeffs: activeFeeds.map((f) => f.caPct - targets.caPRatioMin * f.pPct),
    rhs: 0,
    kind: 'ge',
    penalty: (140 / Math.max(0.5, dmiScale)) * penScale,
  });

  // 8. Kuru dönem ineklerde Potasyum üst sınırı
  if (stage.isDryCow) {
    rows.push({
      coeffs: activeFeeds.map((f) => (f.kPct - targets.kMaxPct) / 100),
      rhs: 0,
      kind: 'le',
      penalty: (220 / dmiScale) * penScale,
    });
  }

  // 9. Yem bazlı fizyolojik tavan oranları (% KM)
  for (let i = 0; i < n; i++) {
    const feed = activeFeeds[i];
    const maxPct = getFeedMaxPctDm(feed, stage.isYoung, stage.isDryCow);
    const frac = Math.max(0, Math.min(1, maxPct / 100));
    const coeffs = activeFeeds.map((_, j) => (j === i ? 1 - frac : -frac));
    rows.push({
      coeffs,
      rhs: 0,
      kind: 'le',
      penalty: (350 / dmiScale) * penScale * 2.0, // Sert fizyolojik sınır
    });
  }

  // 10. Kullanıcı tarafından kilitlenmiş / min-max girilmiş yem miktarları (kg taze -> kg KM)
  for (let i = 0; i < n; i++) {
    const sel = activeSelections[i];
    const feed = activeFeeds[i];
    const dmFrac = feed.dmPct / 100;
    if (typeof sel.minKgAsFed === 'number' && sel.minKgAsFed > 0) {
      const coeffs = new Array<number>(n).fill(0);
      coeffs[i] = 1;
      rows.push({
        coeffs,
        rhs: sel.minKgAsFed * dmFrac,
        kind: 'ge',
        penalty: 50000,
      });
    }
    if (typeof sel.maxKgAsFed === 'number' && sel.maxKgAsFed >= 0) {
      const coeffs = new Array<number>(n).fill(0);
      coeffs[i] = 1;
      rows.push({
        coeffs,
        rhs: sel.maxKgAsFed * dmFrac,
        kind: 'le',
        penalty: 50000,
      });
    }
  }

  const sol = buildAndSolveLP(feedCostsDm, rows);

  // Yuvarlama: küçükbaşta 5g (mineralde 1g), büyükbaşta 10g (mineralde 5g)
  const amountsAsFed: Record<string, number> = {};
  for (let i = 0; i < n; i++) {
    const feed = activeFeeds[i];
    const dmKg = Math.max(0, sol.x[i]);
    const asFed = dmKg / (feed.dmPct / 100);
    const step =
      profile.species === 'small_ruminant'
        ? feed.category === 'mineral'
          ? 0.001
          : 0.005
        : feed.category === 'mineral'
          ? 0.005
          : 0.01;
    const rounded = Math.round(asFed / step) * step;
    amountsAsFed[feed.id] = asFed < step * 0.5 ? 0 : Number(rounded.toFixed(3));
  }

  const updatedSelections: FeedSelection[] = selections.map((s) =>
    s.enabled && s.feedId in amountsAsFed
      ? { ...s, amountAsFed: amountsAsFed[s.feedId] }
      : { ...s, amountAsFed: 0 }
  );

  const analysis = analyzeRation(profile, targets, feeds, updatedSelections);

  const unmetNotes: string[] = [];
  if (analysis.coverage.energy < 94) {
    unmetNotes.push(
      `Eldeki yemlerle enerji hedefinin %${analysis.coverage.energy.toFixed(0)}'ine ulaşılabildi; mısır, arpa veya mısır silajı ekleyin.`
    );
  }
  if (analysis.coverage.cp < 94) {
    unmetNotes.push(
      `Protein hedefinin %${analysis.coverage.cp.toFixed(0)}'ine ulaşılabildi; soya, ayçiçek veya kanola küspesi ekleyin.`
    );
  }
  if (analysis.ndfPctDm < targets.ndfMinPct - 0.5 || analysis.foragePctDm < targets.forageMinPct - 2) {
    unmetNotes.push(
      'Rumen lif dengesi için eldeki kaba yem çeşitlerini (yonca, saman, çayır otu) artırın.'
    );
  }
  if (analysis.coverage.ca < 90) {
    unmetNotes.push('Kalsiyum açığını kapatmak için Mermer Tozu (CaCO₃) eklemeniz önerilir.');
  }
  if (analysis.coverage.p < 90) {
    unmetNotes.push('Fosfor açığını kapatmak için DCP (Dikalsiyum Fosfat) eklemeniz önerilir.');
  }
  if (stage.isMaleOrRiskUrolithiasis && analysis.pG > 0 && analysis.caPRatio < 1.95) {
    unmetNotes.push('Erkek hayvanlarda idrar taşı riskine karşı Mermer Tozu ekleyerek Ca:P ≥ 2.0 sağlayın.');
  }

  const success = analysis.totalDmKg > 0.05;
  const statusMessage = !success
    ? 'Uygun bir rasyon oluşturulamadı; daha fazla yem seçin.'
    : analysis.score >= 90
      ? mode === 'cost'
        ? 'Ekonomik ve tam dengeli en iyi rasyon oluşturuldu.'
        : 'Maksimum besin uyumlu rasyon oluşturuldu.'
      : 'Eldeki yemlerle en yakın dengeli rasyon oluşturuldu (eksik önerilerine bakın).';

  return {
    success,
    statusMessage,
    mode,
    amountsAsFed,
    analysis,
    unmetNotes,
    solverIterations: sol.iterations,
  };
}
