export type Species = 'cattle' | 'small_ruminant';
export type SmallRuminantSubtype = 'sheep' | 'goat';
export type Purpose = 'dairy' | 'beef';
export type FeedCategory = 'forage' | 'grain' | 'protein' | 'compound' | 'mineral';

export type StageId =
  // Büyükbaş - Süt / Dişi
  | 'cattle_calf'
  | 'cattle_heifer_grow'
  | 'cattle_heifer_preg'
  | 'cattle_lact_early'
  | 'cattle_lact_mid'
  | 'cattle_dry_far'
  | 'cattle_dry_close'
  // Büyükbaş - Besilik Erkek
  | 'cattle_beef_start'
  | 'cattle_beef_grow'
  | 'cattle_beef_finish'
  // Küçükbaş - Süt / Damızlık Dişi
  | 'sr_lamb_kid'
  | 'sr_replacement'
  | 'sr_preg_early'
  | 'sr_preg_late'
  | 'sr_lactation'
  | 'sr_dry'
  // Küçükbaş - Besilik Erkek
  | 'sr_beef_start'
  | 'sr_beef_finish'
  | 'sr_ram_buck';

export interface FeedItem {
  id: string;
  name: string;
  shortName: string;
  category: FeedCategory;
  /** Kuru madde (%) */
  dmPct: number;
  /** Ham protein (% KM) */
  cpPct: number;
  /** Metabolik enerji (Mcal / kg KM) */
  meMcalPerKgDm: number;
  /** Net enerji laktasyon (Mcal / kg KM) */
  nelMcalPerKgDm: number;
  /** Nötr deterjan lif (% KM) */
  ndfPct: number;
  /** Asit deterjan lif (% KM) */
  adfPct: number;
  /** Nişasta (% KM) */
  starchPct: number;
  /** Kalsiyum (% KM) */
  caPct: number;
  /** Fosfor (% KM) */
  pPct: number;
  /** Magnezyum (% KM) */
  mgPct: number;
  /** Potasyum (% KM) */
  kPct: number;
  /** Sodyum (% KM) */
  naPct: number;
  /** Birim fiyat (₺ / kg taze) */
  pricePerKgAsFed: number;
  /** Fiyatın kaynağı: internetten canlı, baz referans veya kullanıcı özel girişi */
  priceOrigin?: 'live' | 'reference' | 'custom';
  /** Kısa fiyat kaynak adı */
  priceSource?: string;
  /** Fiyatın güncellendiği tarih (GG.AA.YYYY) */
  priceUpdatedAt?: string;
  /** Genel rasyonda önerilen maksimum oran (% KM) */
  maxPctDmGeneral: number;
  /** Genç hayvanlarda (buzağı, kuzu, oğlak) önerilen maksimum oran (% KM) */
  maxPctDmYoung: number;
  /** Kuru dönem sığırlarda maksimum oran (% KM) - opsiyonel */
  maxPctDmDry?: number;
  /** Kaynak / kullanım notu */
  notes: string;
  /** Kullanıcı tarafından eklenmiş özel yem mi? */
  isCustom?: boolean;
}

export interface FeedSelection {
  feedId: string;
  enabled: boolean;
  /** Kullanıcı tarafından girilen günlük taze miktar (kg / baş / gün) */
  amountAsFed: number;
  /** Optimizasyonda zorunlu minimum miktar (kg taze) */
  minKgAsFed?: number;
  /** Optimizasyonda zorunlu maksimum miktar (kg taze) */
  maxKgAsFed?: number;
}

export interface AnimalProfile {
  species: Species;
  subtype: SmallRuminantSubtype;
  purpose: Purpose;
  stageId: StageId;
  /** Canlı ağırlık (kg) */
  bodyWeightKg: number;
  /** Sürüdeki baş sayısı */
  headCount: number;
  /** Günlük canlı ağırlık artışı hedefi (kg/gün) - büyüme ve besi */
  adgKg: number;
  /** Günlük süt verimi (kg/gün) - laktasyon */
  milkYieldKg: number;
  /** Süt yağı (%) */
  milkFatPct: number;
  /** Süt proteini (%) */
  milkProteinPct: number;
  /** Laktasyon günü (DIM) */
  dimDays: number;
  /** Gebelik günü (sığır: 0-280, küçükbaş: 0-150) */
  gestationDays: number;
  /** Beklenen yavru sayısı (küçükbaş geç gebelik: 1, 2, 3) */
  litterSize: 1 | 2 | 3;
  /** Küçükbaş kuru dönem için aşım öncesi flushing */
  flushingEnabled: boolean;
}

export interface StageDefinition {
  id: StageId;
  species: Species;
  purpose: Purpose;
  title: string;
  shortTitle: string;
  ageRange: string;
  weightRange: string;
  summary: string;
  clinicalTip: string;
  energyBasis: 'NEL' | 'ME';
  isYoung: boolean;
  isMaleOrRiskUrolithiasis: boolean;
  isDryCow: boolean;
  fields: {
    adg?: boolean;
    milk?: boolean;
    dim?: boolean;
    gestation?: boolean;
    litterSize?: boolean;
    flushing?: boolean;
  };
  defaults: {
    bodyWeightKg: number;
    adgKg: number;
    milkYieldKg: number;
    milkFatPct: number;
    milkProteinPct: number;
    dimDays: number;
    gestationDays: number;
    litterSize: 1 | 2 | 3;
    flushingEnabled: boolean;
  };
  recommendedFeedIds: string[];
  minWeight: number;
  maxWeight: number;
  maxAdg?: number;
  maxMilk?: number;
  maxGestation?: number;
}

export interface NutrientTargets {
  energyBasis: 'NEL' | 'ME';
  dmiTargetKg: number;
  dmiMinKg: number;
  dmiMaxKg: number;
  /** Birincil enerji hedefi (süt sığırında NEL, diğerlerinde ME) */
  energyTargetMcal: number;
  meTargetMcal: number;
  nelTargetMcal: number;
  /** Ham protein hedefi (g/gün) */
  cpTargetG: number;
  /** Ham protein hedefi (% KM) */
  cpTargetPct: number;
  ndfMinPct: number;
  ndfMaxPct: number;
  adfMinPct: number;
  starchMaxPct: number;
  forageMinPct: number;
  forageMaxPct: number;
  caTargetG: number;
  pTargetG: number;
  caPRatioMin: number;
  mgTargetPct: number;
  naTargetPct: number;
  kMaxPct: number;
  vitAIU: number;
  vitDIU: number;
  vitEIU: number;
  /** Enerji ihtiyacının alt kırılımı */
  breakdown: {
    maintenanceMcal: number;
    productionMcal: number;
    pregnancyMcal: number;
    growthMcal: number;
  };
  standardLabel: string;
}

export type OverrideableTargetKey =
  | 'dmiTargetKg'
  | 'energyTargetMcal'
  | 'cpTargetG'
  | 'ndfMinPct'
  | 'starchMaxPct'
  | 'forageMinPct'
  | 'caTargetG'
  | 'pTargetG'
  | 'caPRatioMin';

export type TargetOverrides = Partial<Record<OverrideableTargetKey, number>>;

export interface RationLineAnalysis {
  feed: FeedItem;
  amountAsFed: number;
  amountDm: number;
  dmSharePct: number;
  asFedSharePct: number;
  costTl: number;
  meMcal: number;
  nelMcal: number;
  cpG: number;
  caG: number;
  pG: number;
}

export type AlertSeverity = 'critical' | 'warning' | 'info' | 'ok';

export interface RationAlert {
  id: string;
  severity: AlertSeverity;
  title: string;
  message: string;
  suggestion?: string;
}

export interface RationAnalysis {
  lines: RationLineAnalysis[];
  totalAsFedKg: number;
  totalDmKg: number;
  dryMatterPct: number;
  dmiPctBodyWeight: number;
  foragePctDm: number;
  concentratePctDm: number;
  totalMeMcal: number;
  totalNelMcal: number;
  primaryEnergyMcal: number;
  totalCpG: number;
  cpPctDm: number;
  ndfPctDm: number;
  adfPctDm: number;
  starchPctDm: number;
  caG: number;
  pG: number;
  caPctDm: number;
  pPctDm: number;
  caPRatio: number;
  mgPctDm: number;
  kPctDm: number;
  naPctDm: number;
  costPerHeadDay: number;
  costPerHerdDay: number;
  costPerKgDm: number;
  costPerKgMilk: number | null;
  costPerKgGain: number | null;
  score: number;
  alerts: RationAlert[];
  /** Besin hedeflerine göre karşılanma yüzdeleri */
  coverage: {
    dmi: number;
    energy: number;
    cp: number;
    ndf: number;
    ca: number;
    p: number;
  };
}

export type OptimizationMode = 'cost' | 'nutrition';

export interface OptimizationResult {
  success: boolean;
  statusMessage: string;
  mode: OptimizationMode;
  amountsAsFed: Record<string, number>;
  analysis: RationAnalysis;
  unmetNotes: string[];
  solverIterations: number;
}

export interface FarmPreset {
  id: string;
  name: string;
  description: string;
  species: Species;
  purpose: Purpose;
  feedIds: string[];
}

export interface SavedRation {
  id: string;
  name: string;
  createdAt: string;
  profile: AnimalProfile;
  targetOverrides: TargetOverrides;
  selections: FeedSelection[];
  costPerHeadDay: number;
  score: number;
  summaryText: string;
}

export interface CustomFeedOverrides {
  [feedId: string]: Partial<FeedItem>;
}

export interface LivePriceQuote {
  feedId: string;
  pricePerKgAsFed: number;
  source: string;
  updatedAt: string;
  origin: 'live' | 'reference';
}

export interface LivePricesResponse {
  fetchedAt: string;
  liveCount: number;
  sourcesChecked: string[];
  quotes: Record<string, LivePriceQuote>;
}
