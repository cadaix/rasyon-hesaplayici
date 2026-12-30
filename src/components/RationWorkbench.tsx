'use client';

import { useEffect, useMemo, useState } from 'react';
import AnimalProfileForm from '@/components/AnimalProfileForm';
import CustomFeedModal from '@/components/CustomFeedModal';
import FeedSelectorTable from '@/components/FeedSelectorTable';
import NutrientTargetsPanel from '@/components/NutrientTargetsPanel';
import RationAnalysisPanel from '@/components/RationAnalysisPanel';
import SavedRationsModal from '@/components/SavedRationsModal';
import { BASELINE_PRICE_DATE, DEFAULT_FEEDS } from '@/data/feeds';
import { createDefaultProfile, getStageById, getStagesFor } from '@/data/stages';
import { optimizeRation } from '@/lib/optimizer';
import { analyzeRation } from '@/lib/rationCalc';
import { calculateNutrientTargets } from '@/lib/requirements';
import {
  clearAllPriceOverrides,
  clearFeedPriceOverride,
  getCustomPriceOverrideCount,
  getMergedFeeds,
  isMarketCacheFresh,
  loadCustomFeeds,
  loadFeedOverrides,
  loadMarketPrices,
  loadSavedRations,
  saveCustomFeeds,
  saveFeedOverrides,
  saveMarketPrices,
  saveRationsList,
} from '@/lib/storage';
import {
  AnimalProfile,
  FarmPreset,
  FeedItem,
  FeedSelection,
  LivePricesResponse,
  OptimizationMode,
  OptimizationResult,
  OverrideableTargetKey,
  Purpose,
  SavedRation,
  SmallRuminantSubtype,
  Species,
  StageId,
  TargetOverrides,
} from '@/types/ration';
import { Check, Sparkles } from 'lucide-react';

function buildInitialSelections(feeds: FeedItem[], enabledIds: string[]): FeedSelection[] {
  const set = new Set(enabledIds);
  return feeds.map((f) => ({
    feedId: f.id,
    enabled: set.has(f.id),
    amountAsFed: 0,
  }));
}

function buildInitialState() {
  const initialProfile = createDefaultProfile('cattle_lact_early');
  const stage = getStageById(initialProfile.stageId);
  const initialTargets = calculateNutrientTargets(initialProfile);
  const initialSelections = buildInitialSelections(DEFAULT_FEEDS, stage.recommendedFeedIds);
  const opt = optimizeRation(initialProfile, initialTargets, DEFAULT_FEEDS, initialSelections, 'cost');
  const filledSelections = initialSelections.map((s) => ({
    ...s,
    amountAsFed: opt.amountsAsFed[s.feedId] ?? 0,
  }));
  return {
    initialProfile,
    initialSelections: filledSelections,
    initialOpt: opt,
  };
}

export default function RationWorkbench() {
  const init = useMemo(() => buildInitialState(), []);

  const [feeds, setFeeds] = useState<FeedItem[]>(DEFAULT_FEEDS);
  const [profile, setProfile] = useState<AnimalProfile>(init.initialProfile);
  const [targetOverrides, setTargetOverrides] = useState<TargetOverrides>({});
  const [selections, setSelections] = useState<FeedSelection[]>(init.initialSelections);
  const [optMode, setOptMode] = useState<OptimizationMode>('cost');
  const [lastOptResult, setLastOptResult] = useState<OptimizationResult | null>(init.initialOpt);
  const [savedRations, setSavedRations] = useState<SavedRation[]>([]);

  const [priceRefreshing, setPriceRefreshing] = useState(false);
  const [priceUpdatedAt, setPriceUpdatedAt] = useState(BASELINE_PRICE_DATE);
  const [livePriceCount, setLivePriceCount] = useState(0);
  const [customPriceCount, setCustomPriceCount] = useState(0);

  const [feedModalOpen, setFeedModalOpen] = useState(false);
  const [editingFeed, setEditingFeed] = useState<FeedItem | undefined>(undefined);
  const [savedModalOpen, setSavedModalOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((current) => (current === msg ? null : current));
    }, 3000);
  };

  const syncPriceMeta = (merged: FeedItem[]) => {
    setLivePriceCount(merged.filter((f) => f.priceOrigin === 'live').length);
    setCustomPriceCount(getCustomPriceOverrideCount());
    const cache = loadMarketPrices();
    if (cache?.fetchedAt) {
      const d = new Date(cache.fetchedAt);
      if (Number.isFinite(d.getTime())) {
        setPriceUpdatedAt(
          new Intl.DateTimeFormat('tr-TR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            timeZone: 'Europe/Istanbul',
          }).format(d)
        );
      }
    } else {
      setPriceUpdatedAt(BASELINE_PRICE_DATE);
    }
  };

  const fetchLatestPrices = async (silent: boolean) => {
    setPriceRefreshing(true);
    try {
      const res = await fetch('/api/feed-prices');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as LivePricesResponse;
      saveMarketPrices(data);
      const merged = getMergedFeeds();
      setFeeds(merged);
      syncPriceMeta(merged);
      if (!silent) {
        if (data.liveCount > 0) {
          showToast(`${data.liveCount} yem fiyatı internetten güncellendi (özel fiyatlar korundu).`);
        } else {
          showToast('Canlı borsa bağlantısı alınamadı; Aralık 2026 referans fiyatları kullanılıyor.');
        }
      }
    } catch {
      if (!silent) {
        showToast('Fiyat güncellemesi sırasında bağlantı hatası oluştu; mevcut fiyatlar korundu.');
      }
    } finally {
      setPriceRefreshing(false);
    }
  };

  // localStorage'dan özel yemler, fiyat/analiz düzenlemeleri ve kayıtlı rasyonları yükle
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const merged = getMergedFeeds();
      setFeeds(merged);
      syncPriceMeta(merged);
      setSelections((prev) => {
        const existingIds = new Set(prev.map((s) => s.feedId));
        const additions = merged
          .filter((f) => !existingIds.has(f.id))
          .map((f) => ({ feedId: f.id, enabled: false, amountAsFed: 0 }));
        return additions.length > 0 ? [...prev, ...additions] : prev;
      });
      setSavedRations(loadSavedRations());

      const cached = loadMarketPrices();
      if (!isMarketCacheFresh(cached)) {
        void fetchLatestPrices(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const targets = useMemo(
    () => calculateNutrientTargets(profile, targetOverrides),
    [profile, targetOverrides]
  );

  const analysis = useMemo(
    () => analyzeRation(profile, targets, feeds, selections),
    [profile, targets, feeds, selections]
  );

  const runOptimize = (
    nextProfile = profile,
    nextOverrides = targetOverrides,
    nextFeeds = feeds,
    nextSelections = selections,
    nextMode = optMode,
    silent = false
  ) => {
    const nextTargets = calculateNutrientTargets(nextProfile, nextOverrides);
    const res = optimizeRation(nextProfile, nextTargets, nextFeeds, nextSelections, nextMode);
    setSelections((prev) =>
      (nextSelections === prev ? prev : nextSelections).map((s) => ({
        ...s,
        amountAsFed: s.enabled ? (res.amountsAsFed[s.feedId] ?? 0) : 0,
      }))
    );
    setLastOptResult(res);
    if (!silent) showToast(res.statusMessage);
  };

  const handleStageSwitch = (stageId: StageId, speciesOverride?: Species, subtypeOverride?: SmallRuminantSubtype) => {
    const stage = getStageById(stageId);
    const nextProfile: AnimalProfile = {
      ...createDefaultProfile(stageId, speciesOverride),
      headCount: speciesOverride && speciesOverride !== profile.species
        ? speciesOverride === 'cattle' ? 20 : 50
        : profile.headCount,
      subtype: subtypeOverride ?? profile.subtype,
    };
    const nextSelections = buildInitialSelections(feeds, stage.recommendedFeedIds);
    setProfile(nextProfile);
    setTargetOverrides({});
    runOptimize(nextProfile, {}, feeds, nextSelections, optMode, true);
    showToast(`${stage.title} için örnek rasyon oluşturuldu.`);
  };

  const handleSpeciesChange = (species: Species) => {
    if (species === profile.species) return;
    const defaultStage: StageId =
      species === 'cattle'
        ? profile.purpose === 'dairy' ? 'cattle_lact_early' : 'cattle_beef_grow'
        : profile.purpose === 'dairy' ? 'sr_lactation' : 'sr_beef_finish';
    handleStageSwitch(defaultStage, species, profile.subtype);
  };

  const handlePurposeChange = (purpose: Purpose) => {
    if (purpose === profile.purpose) return;
    const stages = getStagesFor(profile.species, purpose);
    const nextStageId =
      purpose === 'dairy'
        ? profile.species === 'cattle' ? 'cattle_lact_early' : 'sr_lactation'
        : stages[0].id;
    handleStageSwitch(nextStageId, profile.species, profile.subtype);
  };

  const handleSubtypeChange = (subtype: SmallRuminantSubtype) => {
    const nextProfile = { ...profile, subtype };
    setProfile(nextProfile);
    setLastOptResult(null);
  };

  const handleProfileFieldChange = <K extends keyof AnimalProfile>(key: K, value: AnimalProfile[K]) => {
    setProfile((prev) => ({ ...prev, [key]: value }));
    setLastOptResult(null);
  };

  const handleOverrideChange = (key: OverrideableTargetKey, value: number | undefined) => {
    setTargetOverrides((prev) => {
      const next = { ...prev };
      if (typeof value === 'number') next[key] = value;
      else delete next[key];
      return next;
    });
    setLastOptResult(null);
  };

  const handleToggleFeed = (feedId: string, enabled: boolean) => {
    setSelections((prev) => {
      const exists = prev.some((s) => s.feedId === feedId);
      if (!exists) return [...prev, { feedId, enabled, amountAsFed: 0 }];
      return prev.map((s) =>
        s.feedId === feedId ? { ...s, enabled, amountAsFed: enabled ? s.amountAsFed : 0 } : s
      );
    });
    setLastOptResult(null);
  };

  const handleAmountChange = (feedId: string, amountAsFed: number) => {
    setSelections((prev) =>
      prev.map((s) => (s.feedId === feedId ? { ...s, amountAsFed, enabled: true } : s))
    );
    setLastOptResult(null);
  };

  const handleLimitChange = (
    feedId: string,
    field: 'minKgAsFed' | 'maxKgAsFed',
    value: number | undefined
  ) => {
    setSelections((prev) =>
      prev.map((s) => (s.feedId === feedId ? { ...s, [field]: value } : s))
    );
  };

  const handlePriceChange = (feedId: string, price: number) => {
    const isDefault = DEFAULT_FEEDS.some((f) => f.id === feedId);
    if (isDefault) {
      const overrides = loadFeedOverrides();
      overrides[feedId] = {
        ...(overrides[feedId] ?? {}),
        pricePerKgAsFed: price,
        priceOrigin: 'custom',
        priceSource: 'Özel (Siz)',
      };
      saveFeedOverrides(overrides);
      const merged = getMergedFeeds();
      setFeeds(merged);
      syncPriceMeta(merged);
    } else {
      const custom = loadCustomFeeds().map((f) =>
        f.id === feedId ? { ...f, pricePerKgAsFed: price } : f
      );
      saveCustomFeeds(custom);
      setFeeds((prev) => prev.map((f) => (f.id === feedId ? { ...f, pricePerKgAsFed: price } : f)));
    }
    setLastOptResult(null);
  };

  const handleResetFeedPrice = (feedId: string) => {
    clearFeedPriceOverride(feedId);
    const merged = getMergedFeeds();
    setFeeds(merged);
    syncPriceMeta(merged);
    setLastOptResult(null);
    const item = merged.find((f) => f.id === feedId);
    showToast(`${item?.shortName ?? 'Yem'} piyasa fiyatına döndürüldü.`);
  };

  const handleResetAllPrices = () => {
    clearAllPriceOverrides();
    const merged = getMergedFeeds();
    setFeeds(merged);
    syncPriceMeta(merged);
    setLastOptResult(null);
    showToast('Tüm özel fiyatlar güncel piyasa fiyatlarına döndürüldü.');
  };

  const handleApplyPreset = (preset: FarmPreset) => {
    const nextSelections = buildInitialSelections(feeds, preset.feedIds);
    runOptimize(profile, targetOverrides, feeds, nextSelections, optMode, true);
    showToast(`"${preset.name}" şablonu uygulandı ve optimize edildi.`);
  };

  const handleClearAmounts = () => {
    setSelections((prev) => prev.map((s) => ({ ...s, amountAsFed: 0 })));
    setLastOptResult(null);
    showToast('Tüm günlük yem miktarları sıfırlandı.');
  };

  const handleSaveCustomFeed = (feed: FeedItem, isNew: boolean) => {
    if (isNew) {
      const custom = [...loadCustomFeeds(), feed];
      saveCustomFeeds(custom);
      setFeeds((prev) => [...prev, feed]);
      setSelections((prev) => [...prev, { feedId: feed.id, enabled: true, amountAsFed: 0 }]);
      showToast(`"${feed.name}" yem kütüphanesine eklendi ve seçildi.`);
    } else {
      const isDefault = DEFAULT_FEEDS.some((f) => f.id === feed.id);
      if (isDefault) {
        const overrides = loadFeedOverrides();
        overrides[feed.id] = { ...feed };
        saveFeedOverrides(overrides);
      } else {
        const custom = loadCustomFeeds().map((f) => (f.id === feed.id ? feed : f));
        saveCustomFeeds(custom);
      }
      setFeeds((prev) => prev.map((f) => (f.id === feed.id ? feed : f)));
      showToast(`"${feed.name}" analiz değerleri güncellendi.`);
    }
    setFeedModalOpen(false);
    setEditingFeed(undefined);
    setLastOptResult(null);
  };

  const handleSaveRation = () => {
    if (analysis.lines.length === 0) {
      showToast('Kaydetmek için önce en az 1 yem miktarı girin.');
      return;
    }
    const stage = getStageById(profile.stageId);
    const defaultName = `${stage.shortTitle} (${profile.bodyWeightKg} kg) — ${analysis.costPerHeadDay.toFixed(0)} ₺`;
    const name = window.prompt('Bu rasyon için bir ad girin:', defaultName);
    if (!name || !name.trim()) return;

    const record: SavedRation = {
      id: `ration_${Date.now()}`,
      name: name.trim(),
      createdAt: new Date().toISOString(),
      profile: { ...profile },
      targetOverrides: { ...targetOverrides },
      selections: selections.map((s) => ({ ...s })),
      costPerHeadDay: analysis.costPerHeadDay,
      score: analysis.score,
      summaryText: analysis.lines.slice(0, 4).map((l) => `${l.feed.shortName} ${l.amountAsFed.toFixed(1)}kg`).join(', '),
    };
    const next = [record, ...savedRations].slice(0, 30);
    setSavedRations(next);
    saveRationsList(next);
    showToast(`"${record.name}" tarayıcıya kaydedildi.`);
  };

  const handleLoadRation = (record: SavedRation) => {
    setProfile({ ...record.profile });
    setTargetOverrides({ ...record.targetOverrides });
    setSelections(record.selections.map((s) => ({ ...s })));
    setLastOptResult(null);
    setSavedModalOpen(false);
    showToast(`"${record.name}" yüklendi.`);
  };

  const handleDeleteRation = (id: string) => {
    const next = savedRations.filter((r) => r.id !== id);
    setSavedRations(next);
    saveRationsList(next);
    showToast('Kayıtlı rasyon silindi.');
  };

  return (
    <div className="container">
      <div className="page-hero">
        <div>
          <h1 className="page-title">Rasyon Hazırlama &amp; Optimizasyon</h1>
          <p className="page-subtitle">
            Büyükbaş ve küçükbaş hayvanların dönemine göre enerji, protein ve mineral ihtiyaçlarını hesaplayın;
            elinizdeki yemlerle en ekonomik ve sağlıklı rasyonu saniyeler içinde oluşturun.
          </p>
        </div>

        <div className="hero-actions">
          <button
            type="button"
            className="btn btn-accent"
            onClick={() => runOptimize(profile, targetOverrides, feeds, selections, optMode)}
          >
            <Sparkles size={16} />
            Hızlı Optimize Et
          </button>
        </div>
      </div>

      {/* Mobil / Tablet Özet Şeridi */}
      <div className="mobile-summary-strip" aria-label="Hızlı özet">
        <div>
          <div className="kpi-mini-label">Skor</div>
          <div className="kpi-mini-val">{analysis.totalDmKg > 0 ? `${analysis.score}/100` : '—'}</div>
        </div>
        <div>
          <div className="kpi-mini-label">Maliyet</div>
          <div className="kpi-mini-val">{analysis.costPerHeadDay.toFixed(2)} ₺/g</div>
        </div>
        <div>
          <div className="kpi-mini-label">Toplam KM</div>
          <div className="kpi-mini-val">{analysis.totalDmKg.toFixed(2)} kg</div>
        </div>
        <div>
          <div className="kpi-mini-label">{targets.energyBasis}</div>
          <div className="kpi-mini-val">%{analysis.coverage.energy.toFixed(0)}</div>
        </div>
      </div>

      <div className="workbench-grid">
        <div className="workbench-left">
          <AnimalProfileForm
            profile={profile}
            onSpeciesChange={handleSpeciesChange}
            onPurposeChange={handlePurposeChange}
            onStageChange={(id) => handleStageSwitch(id)}
            onSubtypeChange={handleSubtypeChange}
            onFieldChange={handleProfileFieldChange}
          />

          <NutrientTargetsPanel
            targets={targets}
            overrides={targetOverrides}
            onOverrideChange={handleOverrideChange}
            onResetOverrides={() => {
              setTargetOverrides({});
              setLastOptResult(null);
            }}
          />

          <FeedSelectorTable
            profile={profile}
            feeds={feeds}
            selections={selections}
            lastOptResult={lastOptResult}
            optMode={optMode}
            priceRefreshing={priceRefreshing}
            priceUpdatedAt={priceUpdatedAt}
            livePriceCount={livePriceCount}
            customPriceCount={customPriceCount}
            onRefreshPrices={() => void fetchLatestPrices(false)}
            onResetFeedPrice={handleResetFeedPrice}
            onResetAllPrices={handleResetAllPrices}
            onOptModeChange={setOptMode}
            onOptimize={() => runOptimize(profile, targetOverrides, feeds, selections, optMode)}
            onToggleFeed={handleToggleFeed}
            onAmountChange={handleAmountChange}
            onLimitChange={handleLimitChange}
            onPriceChange={handlePriceChange}
            onApplyPreset={handleApplyPreset}
            onClearAmounts={handleClearAmounts}
            onOpenNewFeed={() => {
              setEditingFeed(undefined);
              setFeedModalOpen(true);
            }}
            onEditFeed={(feed) => {
              setEditingFeed(feed);
              setFeedModalOpen(true);
            }}
          />
        </div>

        <RationAnalysisPanel
          profile={profile}
          targets={targets}
          analysis={analysis}
          savedCount={savedRations.length}
          onSaveRation={handleSaveRation}
          onOpenSaved={() => setSavedModalOpen(true)}
        />
      </div>

      {feedModalOpen && (
        <CustomFeedModal
          initialFeed={editingFeed}
          onSave={handleSaveCustomFeed}
          onClose={() => {
            setFeedModalOpen(false);
            setEditingFeed(undefined);
          }}
        />
      )}

      {savedModalOpen && (
        <SavedRationsModal
          rations={savedRations}
          onLoad={handleLoadRation}
          onDelete={handleDeleteRation}
          onClose={() => setSavedModalOpen(false)}
        />
      )}

      {toastMsg && (
        <div className="toast" role="status">
          <Check size={16} />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
