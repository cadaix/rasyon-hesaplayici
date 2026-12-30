import { getStageById } from '@/data/stages';
import { AnimalProfile, NutrientTargets, RationAnalysis } from '@/types/ration';

function csvEscape(value: string | number): string {
  const str = String(value);
  if (str.includes(';') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadRationCsv(
  profile: AnimalProfile,
  targets: NutrientTargets,
  analysis: RationAnalysis
): void {
  const stage = getStageById(profile.stageId);
  const head = Math.max(1, profile.headCount || 1);
  const rows: (string | number)[][] = [
    ['RasyonPro — Günlük Rasyon & TMR Raporu'],
    ['Hayvan Türü', profile.species === 'cattle' ? 'Büyükbaş' : profile.subtype === 'goat' ? 'Küçükbaş (Keçi)' : 'Küçükbaş (Koyun)'],
    ['Dönem', stage.title],
    ['Canlı Ağırlık (kg)', profile.bodyWeightKg],
    ['Sürü Baş Sayısı', head],
    ['Rasyon Skoru', `${analysis.score}/100`],
    ['Günlük Maliyet (₺/baş)', analysis.costPerHeadDay.toFixed(2).replace('.', ',')],
    ['Günlük Sürü Maliyeti (₺/gün)', analysis.costPerHerdDay.toFixed(2).replace('.', ',')],
    [],
    ['Yem Adı', 'Kategori', 'Taze Miktar (kg/baş)', 'Kuru Madde (kg/baş)', 'KM Payı (%)', `Sürü Toplamı (${head} baş, kg/gün)`, 'Birim Fiyat (₺/kg)', 'Günlük Tutar (₺/baş)'],
  ];

  for (const line of analysis.lines) {
    rows.push([
      line.feed.name,
      line.feed.category,
      line.amountAsFed.toFixed(3).replace('.', ','),
      line.amountDm.toFixed(3).replace('.', ','),
      line.dmSharePct.toFixed(1).replace('.', ','),
      (line.amountAsFed * head).toFixed(2).replace('.', ','),
      line.feed.pricePerKgAsFed.toFixed(2).replace('.', ','),
      line.costTl.toFixed(2).replace('.', ','),
    ]);
  }

  rows.push([]);
  rows.push(['Besin Özeti', 'Sağlanan', 'Hedef', 'Karşılama (%)']);
  rows.push(['Kuru Madde (kg/gün)', analysis.totalDmKg.toFixed(2).replace('.', ','), targets.dmiTargetKg.toFixed(2).replace('.', ','), analysis.coverage.dmi.toFixed(0)]);
  rows.push([`${targets.energyBasis} Enerji (Mcal/gün)`, analysis.primaryEnergyMcal.toFixed(2).replace('.', ','), targets.energyTargetMcal.toFixed(2).replace('.', ','), analysis.coverage.energy.toFixed(0)]);
  rows.push(['Ham Protein (g/gün)', analysis.totalCpG.toFixed(0), targets.cpTargetG.toFixed(0), analysis.coverage.cp.toFixed(0)]);
  rows.push(['NDF (% KM)', analysis.ndfPctDm.toFixed(1).replace('.', ','), `min ${targets.ndfMinPct}`, '']);
  rows.push(['Nişasta (% KM)', analysis.starchPctDm.toFixed(1).replace('.', ','), `maks ${targets.starchMaxPct}`, '']);
  rows.push(['Kalsiyum (g/gün)', analysis.caG.toFixed(1).replace('.', ','), targets.caTargetG.toFixed(1).replace('.', ','), analysis.coverage.ca.toFixed(0)]);
  rows.push(['Fosfor (g/gün)', analysis.pG.toFixed(1).replace('.', ','), targets.pTargetG.toFixed(1).replace('.', ','), analysis.coverage.p.toFixed(0)]);
  rows.push(['Ca:P Oranı', analysis.caPRatio.toFixed(2).replace('.', ','), `min ${targets.caPRatioMin}`, '']);

  const csvContent = '\uFEFF' + rows.map((r) => r.map(csvEscape).join(';')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const fileName = `rasyon-${stage.id}-${profile.bodyWeightKg}kg.csv`;
  link.href = url;
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
