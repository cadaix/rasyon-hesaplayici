import assert from 'node:assert/strict';
import { DEFAULT_FEEDS } from '../src/data/feeds';
import { createDefaultProfile, getStageById, STAGES } from '../src/data/stages';
import { optimizeRation } from '../src/lib/optimizer';
import { calculateNutrientTargets } from '../src/lib/requirements';
import { FeedSelection, StageId } from '../src/types/ration';

console.log('=== 1. Tum 19 Fizyolojik Donem Ihtiyac Testi ===');
for (const stage of STAGES) {
  const subtypes = stage.species === 'small_ruminant' ? (['sheep', 'goat'] as const) : (['sheep'] as const);
  for (const subtype of subtypes) {
    const profile = { ...createDefaultProfile(stage.id), subtype };
    const t = calculateNutrientTargets(profile);

    assert.ok(Number.isFinite(t.dmiTargetKg) && t.dmiTargetKg > 0, `${stage.id}/${subtype}: DMI geçersiz`);
    assert.ok(Number.isFinite(t.energyTargetMcal) && t.energyTargetMcal > 0, `${stage.id}/${subtype}: Enerji geçersiz`);
    assert.ok(Number.isFinite(t.cpTargetG) && t.cpTargetG > 0, `${stage.id}/${subtype}: CP geçersiz`);
    assert.ok(t.caTargetG > 0 && t.pTargetG > 0, `${stage.id}/${subtype}: Ca/P geçersiz`);
    assert.ok(t.ndfMinPct < t.ndfMaxPct, `${stage.id}/${subtype}: NDF aralığı geçersiz`);
    assert.ok(t.forageMinPct < t.forageMaxPct, `${stage.id}/${subtype}: Kaba yem aralığı geçersiz`);

    const label = stage.species === 'small_ruminant' ? `${stage.id} (${subtype})` : stage.id;
    console.log(
      `  ✓ ${label.padEnd(28)} KM=${t.dmiTargetKg.toFixed(2)}kg  ${t.energyBasis}=${t.energyTargetMcal.toFixed(2)}Mcal  HP=${t.cpTargetG}g(%${t.cpTargetPct})  Ca=${t.caTargetG}g  P=${t.pTargetG}g`
    );
  }
}

console.log('\n=== 2. Simplex Optimizasyon Senaryolari ===');
interface Scenario {
  name: string;
  stageId: StageId;
  subtype?: 'sheep' | 'goat';
  feedIds: string[];
  minScore: number;
  override?: Partial<ReturnType<typeof createDefaultProfile>>;
}

const scenarios: Scenario[] = [
  {
    name: 'Erken Laktasyon Inek (32 kg sut)',
    stageId: 'cattle_lact_early',
    feedIds: ['yonca', 'misir_silaji', 'saman', 'arpa', 'misir', 'aycicek_kuspesi', 'soya_kuspesi', 'pamuk_tohumu', 'mermer_tozu', 'dcp', 'soda', 'premiks'],
    minScore: 90,
  },
  {
    name: 'Erken Kuru Inek (670 kg)',
    stageId: 'cattle_dry_far',
    feedIds: ['saman', 'cayir_otu', 'misir_silaji', 'arpa', 'aycicek_kuspesi', 'premiks'],
    minScore: 85,
  },
  {
    name: 'Buzagi (85 kg, 0.75 GCAA)',
    stageId: 'cattle_calf',
    feedIds: ['fab_baslangic_yemi', 'yonca', 'cayir_otu', 'misir', 'arpa', 'soya_kuspesi', 'mermer_tozu', 'premiks'],
    minScore: 85,
  },
  {
    name: 'Besi Bitirme Tosun (540 kg, 1.5 GCAA)',
    stageId: 'cattle_beef_finish',
    feedIds: ['misir_silaji', 'saman', 'arpa', 'misir', 'aycicek_kuspesi', 'melas', 'fab_besi_yemi', 'mermer_tozu', 'soda', 'premiks'],
    minScore: 88,
  },
  {
    name: 'Gec Gebe Ikiz Koyun (64 kg)',
    stageId: 'sr_preg_late',
    subtype: 'sheep',
    feedIds: ['yonca', 'cayir_otu', 'arpa', 'misir', 'aycicek_kuspesi', 'soya_kuspesi', 'melas', 'mermer_tozu', 'dcp', 'premiks'],
    minScore: 88,
  },
  {
    name: 'Laktasyon Keci (2.5 kg sut)',
    stageId: 'sr_lactation',
    subtype: 'goat',
    override: { milkYieldKg: 2.5 },
    feedIds: ['yonca', 'cayir_otu', 'misir_silaji', 'arpa', 'misir', 'aycicek_kuspesi', 'soya_kuspesi', 'mermer_tozu', 'dcp', 'soda', 'premiks'],
    minScore: 88,
  },
  {
    name: 'Besi Erkek Kuzu (38 kg)',
    stageId: 'sr_beef_finish',
    subtype: 'sheep',
    feedIds: ['yonca', 'saman', 'arpa', 'misir', 'aycicek_kuspesi', 'fab_besi_yemi', 'mermer_tozu', 'soda', 'premiks'],
    minScore: 85,
  },
  {
    name: 'Kisitli 3 Yemli Ciftlik (Yonca + Arpa + Saman)',
    stageId: 'cattle_lact_mid',
    feedIds: ['yonca', 'arpa', 'saman'],
    minScore: 60,
  },
];

let failed = 0;
for (const sc of scenarios) {
  const stage = getStageById(sc.stageId);
  const profile = {
    ...createDefaultProfile(sc.stageId),
    subtype: sc.subtype ?? 'sheep',
    ...sc.override,
  };
  const targets = calculateNutrientTargets(profile);
  const selections: FeedSelection[] = DEFAULT_FEEDS.map((f) => ({
    feedId: f.id,
    enabled: sc.feedIds.includes(f.id),
    amountAsFed: 0,
  }));

  const res = optimizeRation(profile, targets, DEFAULT_FEEDS, selections, 'cost');
  const a = res.analysis;
  const ok = res.success && a.costPerHeadDay > 0 && a.score >= sc.minScore && Number.isFinite(a.totalDmKg);

  console.log(
    `\n[${ok ? 'PASS' : 'FAIL'}] ${sc.name} (iter=${res.solverIterations}, skor=${a.score}/100, maliyet=${a.costPerHeadDay.toFixed(2)} TL/gün)`
  );
  console.log(
    `   KM=${a.totalDmKg.toFixed(2)}/${targets.dmiTargetKg}kg (%${a.coverage.dmi.toFixed(0)}) | ${targets.energyBasis}=${a.primaryEnergyMcal.toFixed(2)}/${targets.energyTargetMcal}Mcal (%${a.coverage.energy.toFixed(0)}) | HP=${a.totalCpG.toFixed(0)}/${targets.cpTargetG}g (%${a.coverage.cp.toFixed(0)})`
  );
  console.log(
    `   NDF=%${a.ndfPctDm.toFixed(1)} (min ${targets.ndfMinPct}) | Nişasta=%${a.starchPctDm.toFixed(1)} (maks ${targets.starchMaxPct}) | Kaba=%${a.foragePctDm.toFixed(0)} | Ca:P=${a.caPRatio.toFixed(2)} (min ${targets.caPRatioMin})`
  );
  console.log(
    `   Yemler: ${a.lines.map((l) => `${l.feed.shortName}=${l.amountAsFed.toFixed(2)}kg`).join(', ')}`
  );

  // Fizyolojik tavan kontrolü (kısıtlı 3 yemli hariç)
  if (!sc.name.includes('Kisitli')) {
    for (const line of a.lines) {
      const cap = stage.isDryCow && typeof line.feed.maxPctDmDry === 'number'
        ? line.feed.maxPctDmDry
        : stage.isYoung
          ? line.feed.maxPctDmYoung
          : line.feed.maxPctDmGeneral;
      if (line.dmSharePct > cap + 1.5) {
        console.log(`   ⚠ Tavan aşımı: ${line.feed.name} %${line.dmSharePct.toFixed(1)} > %${cap}`);
        failed++;
      }
    }
  }
  if (!ok) failed++;
}

if (failed > 0) {
  console.error(`\nTOPLAM ${failed} TEST BAŞARISIZ!`);
  process.exit(1);
}
console.log('\nTÜM TESTLER BAŞARIYLA GEÇTİ!');
