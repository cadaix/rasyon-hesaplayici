import { getStageById } from '@/data/stages';
import { AnimalProfile, NutrientTargets, TargetOverrides } from '@/types/ration';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round(value: number, decimals = 2): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

/**
 * Sığır gebelik enerjisi (NRC 2001) - 190. günden sonra anlamlı hale gelir.
 */
function calcCattlePregnancyMe(bwKg: number, gestationDays: number): number {
  if (gestationDays <= 190) return 0;
  const calfBirthWt = bwKg * 0.06275; // ~41 kg for 650 kg Holstein
  const mePreg = ((0.00318 * gestationDays - 0.0352) * (calfBirthWt / 45)) / 0.14;
  return Math.max(0, mePreg);
}

/**
 * Büyükbaş ve küçükbaş fizyolojik dönemlere göre NRC tabanlı günlük besin ihtiyaçları.
 * - Süt Sığırı: NRC 2001
 * - Besi Sığırı: NRC 2016
 * - Küçükbaş (Koyun & Keçi): NRC 2007
 */
export function calculateNutrientTargets(
  profile: AnimalProfile,
  overrides?: TargetOverrides
): NutrientTargets {
  const stage = getStageById(profile.stageId);
  const bw = Math.max(stage.minWeight, Math.min(stage.maxWeight, profile.bodyWeightKg || stage.defaults.bodyWeightKg));
  const mbw = Math.pow(bw, 0.75);
  const adg = Math.max(0, profile.adgKg || 0);
  const milk = Math.max(0, profile.milkYieldKg || 0);
  const milkFat = clamp(profile.milkFatPct || (profile.species === 'cattle' ? 3.7 : 6.2), 2.0, 10.0);
  const milkProt = clamp(profile.milkProteinPct || (profile.species === 'cattle' ? 3.2 : 4.8), 2.0, 8.0);
  const dim = clamp(profile.dimDays || 60, 1, 450);
  const gestDays = Math.max(0, profile.gestationDays || 0);

  let dmiTargetKg = 10;
  let dmiMinKg = 9;
  let dmiMaxKg = 11;
  let energyBasis: 'NEL' | 'ME' = stage.energyBasis;
  let meTargetMcal = 20;
  let nelTargetMcal = 13;
  let cpTargetPct = 14;
  let ndfMinPct = 30;
  let ndfMaxPct = 45;
  let adfMinPct = 19;
  let starchMaxPct = 28;
  let forageMinPct = 40;
  let forageMaxPct = 70;
  let caTargetG = 40;
  let pTargetG = 28;
  let caPRatioMin = 1.5;
  let mgTargetPct = 0.25;
  let naTargetPct = 0.20;
  let kMaxPct = 2.0;
  let vitAIU = 50000;
  let vitDIU = 12000;
  let vitEIU = 400;
  let maintenanceMcal = 0;
  let productionMcal = 0;
  let pregnancyMcal = 0;
  let growthMcal = 0;
  let standardLabel = 'NRC 2001 (Süt Sığırı)';

  switch (profile.stageId) {
    // ── BÜYÜKBAŞ: SÜT / DİŞİ ──
    case 'cattle_calf': {
      standardLabel = 'NRC 2001 (Buzağı)';
      energyBasis = 'ME';
      dmiTargetKg = bw * 0.029;
      dmiMinKg = dmiTargetKg * 0.90;
      dmiMaxKg = dmiTargetKg * 1.12;
      maintenanceMcal = 0.10 * mbw;
      growthMcal = 1.15 * Math.pow(bw, 0.355) * Math.pow(Math.max(0.2, adg), 1.2);
      meTargetMcal = maintenanceMcal + growthMcal;
      nelTargetMcal = meTargetMcal * 0.64;
      cpTargetPct = 18.5;
      ndfMinPct = 16;
      ndfMaxPct = 30;
      adfMinPct = 10;
      starchMaxPct = 36;
      forageMinPct = 15;
      forageMaxPct = 40;
      caTargetG = dmiTargetKg * 7.5; // ~0.75% KM
      pTargetG = dmiTargetKg * 4.5;  // ~0.45% KM
      caPRatioMin = 1.5;
      mgTargetPct = 0.20;
      naTargetPct = 0.20;
      kMaxPct = 2.0;
      vitAIU = bw * 110;
      vitDIU = bw * 25;
      vitEIU = bw * 2.0;
      break;
    }

    case 'cattle_heifer_grow': {
      standardLabel = 'NRC 2001 (Büyütme Düvesi)';
      energyBasis = 'ME';
      dmiTargetKg = bw * 0.0235;
      dmiMinKg = dmiTargetKg * 0.92;
      dmiMaxKg = dmiTargetKg * 1.10;
      const nem = 0.086 * mbw;
      const eqsb = 0.891 * bw * (478 / 650);
      const neg = 0.0635 * Math.pow(eqsb, 0.75) * Math.pow(Math.max(0.15, 0.956 * adg), 1.097);
      maintenanceMcal = nem / 0.64;
      growthMcal = neg / 0.42;
      meTargetMcal = maintenanceMcal + growthMcal;
      nelTargetMcal = meTargetMcal * 0.63;
      cpTargetPct = bw < 260 ? 15.0 : 14.0;
      ndfMinPct = 32;
      ndfMaxPct = 50;
      adfMinPct = 21;
      starchMaxPct = 24;
      forageMinPct = 55;
      forageMaxPct = 80;
      caTargetG = dmiTargetKg * 5.2;
      pTargetG = dmiTargetKg * 3.1;
      caPRatioMin = 1.5;
      mgTargetPct = 0.22;
      naTargetPct = 0.18;
      kMaxPct = 2.0;
      vitAIU = bw * 85;
      vitDIU = bw * 22;
      vitEIU = 280;
      break;
    }

    case 'cattle_heifer_preg': {
      standardLabel = 'NRC 2001 (Gebe Düve)';
      energyBasis = 'ME';
      dmiTargetKg = bw * 0.0215;
      dmiMinKg = dmiTargetKg * 0.92;
      dmiMaxKg = dmiTargetKg * 1.10;
      const nem = 0.086 * mbw;
      const eqsb = 0.891 * bw * (478 / 650);
      const neg = 0.0635 * Math.pow(eqsb, 0.75) * Math.pow(Math.max(0.1, 0.956 * adg), 1.097);
      maintenanceMcal = nem / 0.64;
      growthMcal = neg / 0.42;
      pregnancyMcal = calcCattlePregnancyMe(bw, gestDays);
      meTargetMcal = maintenanceMcal + growthMcal + pregnancyMcal;
      nelTargetMcal = meTargetMcal * 0.63;
      cpTargetPct = gestDays > 240 ? 14.8 : 13.5;
      ndfMinPct = 34;
      ndfMaxPct = 52;
      adfMinPct = 22;
      starchMaxPct = 22;
      forageMinPct = 55;
      forageMaxPct = 80;
      caTargetG = dmiTargetKg * 5.5 + (gestDays > 200 ? 6 : 0);
      pTargetG = dmiTargetKg * 3.2 + (gestDays > 200 ? 3.5 : 0);
      caPRatioMin = 1.5;
      mgTargetPct = 0.28;
      naTargetPct = 0.18;
      kMaxPct = 1.7;
      vitAIU = bw * 105;
      vitDIU = bw * 28;
      vitEIU = 800;
      break;
    }

    case 'cattle_lact_early':
    case 'cattle_lact_mid': {
      standardLabel = 'NRC 2001 (Süt Sığırı)';
      energyBasis = 'NEL';
      const isEarly = profile.stageId === 'cattle_lact_early';
      const fcm = 0.4 * milk + 15 * milk * (milkFat / 100);
      const lag = 1 - Math.exp(-0.192 * (dim / 7 + 3.67));
      const baseDmi = (0.372 * fcm + 0.0968 * mbw) * lag;
      dmiTargetKg = clamp(baseDmi, bw * 0.021, bw * 0.044);
      dmiMinKg = dmiTargetKg * 0.92;
      dmiMaxKg = dmiTargetKg * 1.10;

      const nelMaint = 0.080 * mbw;
      const nelMilk = milk * (0.0929 * milkFat + 0.0547 * milkProt + 0.192);
      const mePreg = isEarly ? 0 : calcCattlePregnancyMe(bw, gestDays);
      const nelPreg = mePreg * 0.64;

      maintenanceMcal = nelMaint;
      productionMcal = nelMilk;
      pregnancyMcal = nelPreg;
      nelTargetMcal = nelMaint + nelMilk + nelPreg;
      meTargetMcal = nelTargetMcal / 0.64;

      cpTargetPct = isEarly
        ? clamp(15.2 + milk * 0.065, 16.2, 18.2)
        : clamp(13.6 + milk * 0.065, 14.5, 17.2);

      ndfMinPct = isEarly ? 28 : 30;
      ndfMaxPct = 42;
      adfMinPct = isEarly ? 18 : 20;
      starchMaxPct = isEarly ? 29 : 26;
      forageMinPct = isEarly ? 40 : 45;
      forageMaxPct = isEarly ? 62 : 70;

      const pregCaAbs = gestDays > 190 ? 0.02456 * Math.exp((0.05581 - 0.00007 * gestDays) * gestDays) : 0;
      const pregPAbs = gestDays > 190 ? 0.02743 * Math.exp((0.05527 - 0.000075 * gestDays) * gestDays) : 0;
      caTargetG = (0.031 * bw + 1.22 * milk + pregCaAbs) / 0.42;
      pTargetG = (1.0 * dmiTargetKg + 0.002 * bw + 0.90 * milk + pregPAbs) / 0.65;
      caPRatioMin = 1.5;
      mgTargetPct = 0.25;
      naTargetPct = 0.22;
      kMaxPct = 2.0;
      vitAIU = bw * 110;
      vitDIU = bw * 30;
      vitEIU = isEarly ? 600 : 500;
      break;
    }

    case 'cattle_dry_far': {
      standardLabel = 'NRC 2001 (Erken Kuru Dönem)';
      energyBasis = 'NEL';
      dmiTargetKg = bw * 0.0205;
      dmiMinKg = dmiTargetKg * 0.90;
      dmiMaxKg = dmiTargetKg * 1.12;
      maintenanceMcal = 0.080 * mbw;
      pregnancyMcal = calcCattlePregnancyMe(bw, Math.max(220, gestDays)) * 0.64;
      nelTargetMcal = maintenanceMcal + pregnancyMcal;
      meTargetMcal = nelTargetMcal / 0.62;
      cpTargetPct = 12.2;
      ndfMinPct = 42;
      ndfMaxPct = 62;
      adfMinPct = 27;
      starchMaxPct = 15;
      forageMinPct = 72;
      forageMaxPct = 95;
      caTargetG = dmiTargetKg * 4.5; // ~0.45% KM (düşük kalsiyum)
      pTargetG = dmiTargetKg * 2.6;  // ~0.26% KM
      caPRatioMin = 1.4;
      mgTargetPct = 0.30;
      naTargetPct = 0.14;
      kMaxPct = 1.45;
      vitAIU = bw * 110;
      vitDIU = bw * 30;
      vitEIU = 1000;
      break;
    }

    case 'cattle_dry_close': {
      standardLabel = 'NRC 2001 (Yakın Kuru / Geçiş)';
      energyBasis = 'NEL';
      dmiTargetKg = bw * 0.0182;
      dmiMinKg = dmiTargetKg * 0.90;
      dmiMaxKg = dmiTargetKg * 1.12;
      maintenanceMcal = 0.080 * mbw;
      pregnancyMcal = calcCattlePregnancyMe(bw, Math.max(262, gestDays)) * 0.64;
      // Meme gelişimi & kolostrum için +%10 geçiş payı
      nelTargetMcal = (maintenanceMcal + pregnancyMcal) * 1.10;
      meTargetMcal = nelTargetMcal / 0.63;
      cpTargetPct = 14.5;
      ndfMinPct = 35;
      ndfMaxPct = 50;
      adfMinPct = 22;
      starchMaxPct = 22;
      forageMinPct = 58;
      forageMaxPct = 78;
      caTargetG = dmiTargetKg * 5.2;
      pTargetG = dmiTargetKg * 3.0;
      caPRatioMin = 1.4;
      mgTargetPct = 0.36;
      naTargetPct = 0.14;
      kMaxPct = 1.35;
      vitAIU = bw * 120;
      vitDIU = bw * 35;
      vitEIU = 1500;
      break;
    }

    // ── BÜYÜKBAŞ: BESİLİK ERKEK (NRC 2016) ──
    case 'cattle_beef_start':
    case 'cattle_beef_grow':
    case 'cattle_beef_finish': {
      standardLabel = 'NRC 2016 (Besi Sığırı)';
      energyBasis = 'ME';
      const isStart = profile.stageId === 'cattle_beef_start';
      const isGrow = profile.stageId === 'cattle_beef_grow';

      const dmiFactor = isStart ? 0.0245 : isGrow ? 0.0225 : 0.0205;
      dmiTargetKg = bw * dmiFactor;
      dmiMinKg = dmiTargetKg * 0.90;
      dmiMaxKg = dmiTargetKg * 1.12;

      const nem = 0.085 * mbw;
      const eqsb = 0.891 * bw * (478 / 650);
      const neg = 0.0635 * Math.pow(eqsb, 0.75) * Math.pow(Math.max(0.3, 0.956 * adg), 1.097);
      maintenanceMcal = nem / 0.65;
      growthMcal = neg / 0.44;
      meTargetMcal = maintenanceMcal + growthMcal;
      nelTargetMcal = meTargetMcal * 0.63;

      cpTargetPct = isStart ? 14.5 : isGrow ? 13.2 : 12.0;
      ndfMinPct = isStart ? 28 : isGrow ? 23 : 19;
      ndfMaxPct = isStart ? 42 : isGrow ? 36 : 32;
      adfMinPct = isStart ? 16 : isGrow ? 13 : 11;
      starchMaxPct = isStart ? 32 : isGrow ? 40 : 46;
      forageMinPct = isStart ? 35 : isGrow ? 25 : 15;
      forageMaxPct = isStart ? 58 : isGrow ? 45 : 32;

      caTargetG = dmiTargetKg * (isStart ? 6.5 : isGrow ? 5.8 : 5.2);
      pTargetG = dmiTargetKg * (isStart ? 3.5 : isGrow ? 3.0 : 2.6);
      caPRatioMin = 1.6;
      mgTargetPct = 0.20;
      naTargetPct = 0.16;
      kMaxPct = 1.8;
      vitAIU = bw * 95;
      vitDIU = bw * 22;
      vitEIU = isStart ? 450 : 350;
      break;
    }

    // ── KÜÇÜKBAŞ: SÜT / DAMIZLIK & BESİ (NRC 2007) ──
    case 'sr_lamb_kid': {
      standardLabel = 'NRC 2007 (Kuzu / Oğlak)';
      energyBasis = 'ME';
      const isGoat = profile.subtype === 'goat';
      dmiTargetKg = bw * (isGoat ? 0.036 : 0.038);
      dmiMinKg = dmiTargetKg * 0.88;
      dmiMaxKg = dmiTargetKg * 1.15;
      maintenanceMcal = (isGoat ? 0.105 : 0.095) * mbw;
      growthMcal = adg * (isGoat ? 4.8 : 5.2);
      meTargetMcal = maintenanceMcal + growthMcal;
      nelTargetMcal = meTargetMcal * 0.63;
      cpTargetPct = 17.5;
      ndfMinPct = 18;
      ndfMaxPct = 34;
      adfMinPct = 11;
      starchMaxPct = 35;
      forageMinPct = 18;
      forageMaxPct = 42;
      caTargetG = dmiTargetKg * 8.0;
      pTargetG = dmiTargetKg * 3.8;
      caPRatioMin = 2.0;
      mgTargetPct = 0.18;
      naTargetPct = 0.18;
      kMaxPct = 2.0;
      vitAIU = bw * 90;
      vitDIU = bw * 18;
      vitEIU = 45;
      break;
    }

    case 'sr_replacement': {
      standardLabel = 'NRC 2007 (Toklu / Çebiç)';
      energyBasis = 'ME';
      const isGoat = profile.subtype === 'goat';
      dmiTargetKg = bw * (isGoat ? 0.030 : 0.029);
      dmiMinKg = dmiTargetKg * 0.90;
      dmiMaxKg = dmiTargetKg * 1.12;
      maintenanceMcal = (isGoat ? 0.105 : 0.095) * mbw;
      growthMcal = adg * (isGoat ? 5.6 : 6.2);
      meTargetMcal = maintenanceMcal + growthMcal;
      nelTargetMcal = meTargetMcal * 0.62;
      cpTargetPct = 13.5;
      ndfMinPct = 32;
      ndfMaxPct = 52;
      adfMinPct = 20;
      starchMaxPct = 24;
      forageMinPct = 50;
      forageMaxPct = 78;
      caTargetG = dmiTargetKg * 5.2;
      pTargetG = dmiTargetKg * 2.5;
      caPRatioMin = 1.8;
      mgTargetPct = 0.18;
      naTargetPct = 0.18;
      kMaxPct = 2.0;
      vitAIU = bw * 75;
      vitDIU = bw * 16;
      vitEIU = 55;
      break;
    }

    case 'sr_preg_early': {
      standardLabel = 'NRC 2007 (Erken Gebelik)';
      energyBasis = 'ME';
      const isGoat = profile.subtype === 'goat';
      dmiTargetKg = bw * (isGoat ? 0.025 : 0.023);
      dmiMinKg = dmiTargetKg * 0.90;
      dmiMaxKg = dmiTargetKg * 1.12;
      maintenanceMcal = (isGoat ? 0.105 : 0.095) * mbw;
      pregnancyMcal = maintenanceMcal * 0.14;
      meTargetMcal = maintenanceMcal + pregnancyMcal;
      nelTargetMcal = meTargetMcal * 0.62;
      cpTargetPct = 11.2;
      ndfMinPct = 38;
      ndfMaxPct = 58;
      adfMinPct = 24;
      starchMaxPct = 18;
      forageMinPct = 65;
      forageMaxPct = 90;
      caTargetG = dmiTargetKg * 4.5;
      pTargetG = dmiTargetKg * 2.4;
      caPRatioMin = 1.6;
      mgTargetPct = 0.18;
      naTargetPct = 0.18;
      kMaxPct = 2.0;
      vitAIU = bw * 85;
      vitDIU = bw * 18;
      vitEIU = 65;
      break;
    }

    case 'sr_preg_late': {
      standardLabel = 'NRC 2007 (Geç Gebelik)';
      energyBasis = 'ME';
      const isGoat = profile.subtype === 'goat';
      const litterMult = profile.litterSize === 3 ? 0.85 : profile.litterSize === 2 ? 0.62 : 0.38;
      dmiTargetKg = bw * (profile.litterSize >= 2 ? 0.029 : 0.027);
      dmiMinKg = dmiTargetKg * 0.90;
      dmiMaxKg = dmiTargetKg * 1.12;
      maintenanceMcal = (isGoat ? 0.105 : 0.095) * mbw;
      pregnancyMcal = maintenanceMcal * litterMult;
      meTargetMcal = maintenanceMcal + pregnancyMcal;
      nelTargetMcal = meTargetMcal * 0.62;
      cpTargetPct = profile.litterSize === 3 ? 15.2 : profile.litterSize === 2 ? 14.2 : 12.8;
      ndfMinPct = 28;
      ndfMaxPct = 46;
      adfMinPct = 18;
      starchMaxPct = 26;
      forageMinPct = 42;
      forageMaxPct = 65;
      caTargetG = dmiTargetKg * (profile.litterSize >= 2 ? 6.8 : 5.6);
      pTargetG = dmiTargetKg * (profile.litterSize >= 2 ? 3.4 : 2.9);
      caPRatioMin = 1.8;
      mgTargetPct = 0.22;
      naTargetPct = 0.18;
      kMaxPct = 2.0;
      vitAIU = bw * 110;
      vitDIU = bw * 22;
      vitEIU = 100;
      break;
    }

    case 'sr_lactation': {
      standardLabel = 'NRC 2007 (Küçükbaş Laktasyon)';
      energyBasis = 'ME';
      const isGoat = profile.subtype === 'goat';
      dmiTargetKg = clamp(bw * 0.024 + milk * 0.42, bw * 0.028, bw * 0.055);
      dmiMinKg = dmiTargetKg * 0.90;
      dmiMaxKg = dmiTargetKg * 1.12;
      maintenanceMcal = (isGoat ? 0.105 : 0.095) * mbw;
      // Koyun/keçi sütü enerji yoğunluğu: ~1.10-1.65 Mcal ME/kg süt
      const mePerKgMilk = (0.0929 * milkFat + 0.0547 * milkProt + 0.192) / 0.62;
      productionMcal = milk * mePerKgMilk;
      meTargetMcal = maintenanceMcal + productionMcal;
      nelTargetMcal = meTargetMcal * 0.62;
      cpTargetPct = clamp(13.5 + milk * 0.9, 14.5, 17.5);
      ndfMinPct = 28;
      ndfMaxPct = 45;
      adfMinPct = 18;
      starchMaxPct = 27;
      forageMinPct = 40;
      forageMaxPct = 66;
      caTargetG = bw * 0.045 + milk * 3.2;
      pTargetG = bw * 0.032 + milk * 1.9;
      caPRatioMin = 1.6;
      mgTargetPct = 0.22;
      naTargetPct = 0.20;
      kMaxPct = 2.0;
      vitAIU = bw * 110;
      vitDIU = bw * 25;
      vitEIU = 95;
      break;
    }

    case 'sr_dry': {
      standardLabel = profile.flushingEnabled
        ? 'NRC 2007 (Flushing / Aşım Öncesi)'
        : 'NRC 2007 (Kuru / Dinlenme)';
      energyBasis = 'ME';
      const isGoat = profile.subtype === 'goat';
      const flush = profile.flushingEnabled;
      dmiTargetKg = bw * (flush ? 0.026 : 0.021);
      dmiMinKg = dmiTargetKg * 0.90;
      dmiMaxKg = dmiTargetKg * 1.12;
      maintenanceMcal = (isGoat ? 0.105 : 0.095) * mbw;
      productionMcal = flush ? maintenanceMcal * 0.28 : 0;
      meTargetMcal = maintenanceMcal + productionMcal;
      nelTargetMcal = meTargetMcal * 0.62;
      cpTargetPct = flush ? 12.8 : 10.2;
      ndfMinPct = flush ? 34 : 42;
      ndfMaxPct = flush ? 54 : 62;
      adfMinPct = flush ? 22 : 26;
      starchMaxPct = flush ? 22 : 14;
      forageMinPct = flush ? 55 : 72;
      forageMaxPct = flush ? 80 : 95;
      caTargetG = dmiTargetKg * 4.2;
      pTargetG = dmiTargetKg * 2.2;
      caPRatioMin = 1.6;
      mgTargetPct = 0.18;
      naTargetPct = 0.16;
      kMaxPct = 2.0;
      vitAIU = bw * 70;
      vitDIU = bw * 15;
      vitEIU = flush ? 85 : 50;
      break;
    }

    case 'sr_beef_start': {
      standardLabel = 'NRC 2007 (Kuzu/Oğlak Besi Baş.)';
      energyBasis = 'ME';
      const isGoat = profile.subtype === 'goat';
      dmiTargetKg = bw * 0.036;
      dmiMinKg = dmiTargetKg * 0.88;
      dmiMaxKg = dmiTargetKg * 1.14;
      maintenanceMcal = (isGoat ? 0.105 : 0.095) * mbw;
      growthMcal = adg * (isGoat ? 5.6 : 6.0);
      meTargetMcal = maintenanceMcal + growthMcal;
      nelTargetMcal = meTargetMcal * 0.62;
      cpTargetPct = 15.8;
      ndfMinPct = 20;
      ndfMaxPct = 36;
      adfMinPct = 12;
      starchMaxPct = 36;
      forageMinPct = 20;
      forageMaxPct = 42;
      caTargetG = dmiTargetKg * 7.8;
      pTargetG = dmiTargetKg * 3.6;
      caPRatioMin = 2.0;
      mgTargetPct = 0.18;
      naTargetPct = 0.20;
      kMaxPct = 1.9;
      vitAIU = bw * 95;
      vitDIU = bw * 18;
      vitEIU = 55;
      break;
    }

    case 'sr_beef_finish': {
      standardLabel = 'NRC 2007 (Kuzu/Toklu Besi Bitirme)';
      energyBasis = 'ME';
      const isGoat = profile.subtype === 'goat';
      dmiTargetKg = bw * 0.032;
      dmiMinKg = dmiTargetKg * 0.88;
      dmiMaxKg = dmiTargetKg * 1.14;
      maintenanceMcal = (isGoat ? 0.105 : 0.095) * mbw;
      growthMcal = adg * (isGoat ? 6.4 : 7.0);
      meTargetMcal = maintenanceMcal + growthMcal;
      nelTargetMcal = meTargetMcal * 0.62;
      cpTargetPct = 13.8;
      ndfMinPct = 18;
      ndfMaxPct = 32;
      adfMinPct = 11;
      starchMaxPct = 42;
      forageMinPct = 15;
      forageMaxPct = 34;
      caTargetG = dmiTargetKg * 7.5;
      pTargetG = dmiTargetKg * 3.4;
      caPRatioMin = 2.0;
      mgTargetPct = 0.18;
      naTargetPct = 0.20;
      kMaxPct = 1.9;
      vitAIU = bw * 95;
      vitDIU = bw * 18;
      vitEIU = 60;
      break;
    }

    case 'sr_ram_buck': {
      standardLabel = 'NRC 2007 (Koç / Teke)';
      energyBasis = 'ME';
      const isGoat = profile.subtype === 'goat';
      dmiTargetKg = bw * 0.025;
      dmiMinKg = dmiTargetKg * 0.90;
      dmiMaxKg = dmiTargetKg * 1.12;
      maintenanceMcal = (isGoat ? 0.108 : 0.098) * mbw;
      growthMcal = adg * 7.2;
      meTargetMcal = maintenanceMcal + growthMcal;
      nelTargetMcal = meTargetMcal * 0.62;
      cpTargetPct = 12.2;
      ndfMinPct = 30;
      ndfMaxPct = 50;
      adfMinPct = 19;
      starchMaxPct = 26;
      forageMinPct = 48;
      forageMaxPct = 75;
      caTargetG = dmiTargetKg * 6.0;
      pTargetG = dmiTargetKg * 2.8;
      caPRatioMin = 2.0;
      mgTargetPct = 0.18;
      naTargetPct = 0.18;
      kMaxPct = 2.0;
      vitAIU = bw * 90;
      vitDIU = bw * 20;
      vitEIU = 100;
      break;
    }
  }

  let cpTargetG = dmiTargetKg * cpTargetPct * 10;
  let energyTargetMcal = energyBasis === 'NEL' ? nelTargetMcal : meTargetMcal;

  // Kullanıcı tarafından girilen özel besin hedefleri (varsa) uygulanır
  if (overrides) {
    if (typeof overrides.dmiTargetKg === 'number' && overrides.dmiTargetKg > 0) {
      dmiTargetKg = overrides.dmiTargetKg;
      dmiMinKg = dmiTargetKg * 0.92;
      dmiMaxKg = dmiTargetKg * 1.10;
    }
    if (typeof overrides.energyTargetMcal === 'number' && overrides.energyTargetMcal > 0) {
      energyTargetMcal = overrides.energyTargetMcal;
      if (energyBasis === 'NEL') {
        nelTargetMcal = energyTargetMcal;
        meTargetMcal = energyTargetMcal / 0.64;
      } else {
        meTargetMcal = energyTargetMcal;
        nelTargetMcal = energyTargetMcal * 0.63;
      }
    }
    if (typeof overrides.cpTargetG === 'number' && overrides.cpTargetG > 0) {
      cpTargetG = overrides.cpTargetG;
      cpTargetPct = dmiTargetKg > 0 ? cpTargetG / (dmiTargetKg * 10) : cpTargetPct;
    }
    if (typeof overrides.ndfMinPct === 'number' && overrides.ndfMinPct >= 0) {
      ndfMinPct = clamp(overrides.ndfMinPct, 5, 70);
      ndfMaxPct = Math.max(ndfMaxPct, ndfMinPct + 12);
    }
    if (typeof overrides.starchMaxPct === 'number' && overrides.starchMaxPct > 0) {
      starchMaxPct = clamp(overrides.starchMaxPct, 5, 65);
    }
    if (typeof overrides.forageMinPct === 'number' && overrides.forageMinPct >= 0) {
      forageMinPct = clamp(overrides.forageMinPct, 0, 95);
      forageMaxPct = Math.max(forageMaxPct, forageMinPct + 15);
    }
    if (typeof overrides.caTargetG === 'number' && overrides.caTargetG > 0) {
      caTargetG = overrides.caTargetG;
    }
    if (typeof overrides.pTargetG === 'number' && overrides.pTargetG > 0) {
      pTargetG = overrides.pTargetG;
    }
    if (typeof overrides.caPRatioMin === 'number' && overrides.caPRatioMin > 0) {
      caPRatioMin = clamp(overrides.caPRatioMin, 1.0, 3.5);
    }
  }

  return {
    energyBasis,
    dmiTargetKg: round(dmiTargetKg, 2),
    dmiMinKg: round(dmiMinKg, 2),
    dmiMaxKg: round(dmiMaxKg, 2),
    energyTargetMcal: round(energyTargetMcal, 2),
    meTargetMcal: round(meTargetMcal, 2),
    nelTargetMcal: round(nelTargetMcal, 2),
    cpTargetG: round(cpTargetG, 0),
    cpTargetPct: round(cpTargetPct, 1),
    ndfMinPct: round(ndfMinPct, 1),
    ndfMaxPct: round(ndfMaxPct, 1),
    adfMinPct: round(adfMinPct, 1),
    starchMaxPct: round(starchMaxPct, 1),
    forageMinPct: round(forageMinPct, 0),
    forageMaxPct: round(forageMaxPct, 0),
    caTargetG: round(caTargetG, 1),
    pTargetG: round(pTargetG, 1),
    caPRatioMin: round(caPRatioMin, 2),
    mgTargetPct: round(mgTargetPct, 2),
    naTargetPct: round(naTargetPct, 2),
    kMaxPct: round(kMaxPct, 2),
    vitAIU: Math.round(vitAIU),
    vitDIU: Math.round(vitDIU),
    vitEIU: Math.round(vitEIU),
    breakdown: {
      maintenanceMcal: round(maintenanceMcal, 2),
      productionMcal: round(productionMcal, 2),
      pregnancyMcal: round(pregnancyMcal, 2),
      growthMcal: round(growthMcal, 2),
    },
    standardLabel,
  };
}
