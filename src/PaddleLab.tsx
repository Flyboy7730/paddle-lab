import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  Alert,
  LayoutChangeEvent,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { captureRef } from "react-native-view-shot";
import Clipboard from "@react-native-clipboard/clipboard";
import type { Modification } from "./physics";
import {
  LAB_HIGH_SWING_WARNING_THRESHOLD_KG_CM2,
  REFINED_FACTORY_BUTT_CAP_GRAMS,
  calculatePaddlePhysics,
  getPerformanceRatings,
  isSwingWeightHighWarningKgCm2,
} from "./physics";
import {
  DEFAULT_BASE_PADDLE,
  DEFAULT_PADDLE_LIBRARY,
  NEOBADGE_STRIP,
  buttCapModification,
  hesacoreModification,
  type HesacoreVariant,
} from "./paddleLabData";
import {
  isInsidePaddle,
  isLegalLeadTapePlacement,
  paddleGeometry,
} from "./paddleGeometry";
import { TournamentLegality } from "./TournamentLegality";
import { PaddleSvgView, type StripMark } from "./PaddleSvgView";
import {
  PRESET_MODS,
  ghostPositionsForPreset,
  ghostStripsFromClockHours,
  stripMarksFromPreset,
  type QuickTunePresetKey,
} from "./quickTunePresets";
import {
  findProTourBenchmark,
  partitionProTourBenchmarks,
} from "./proTourData";
import {
  balanceMmToInchesFromButt,
  formatBuildSummaryText,
  formatDelta,
  gramsToOunces,
  swingKgMm2ToKgCm2,
  twistKgMm2ToKgCm2,
} from "./buildFormatters";

const { lengthMm, widthMm } = DEFAULT_PADDLE_LIBRARY;

const SWING_MIN = 200_000;
const SWING_MAX = 480_000;
const TWIST_MIN = 55_000;
const TWIST_MAX = 95_000;

const RATING_CALIBRATION = {
  swingWeightMinKgMm2: SWING_MIN,
  swingWeightMaxKgMm2: SWING_MAX,
  twistWeightMinKgMm2: TWIST_MIN,
  twistWeightMaxKgMm2: TWIST_MAX,
} as const;

function heatRadii(
  swing: number,
  twist: number,
): { rx: number; ry: number } {
  const tS = (swing - SWING_MIN) / (SWING_MAX - SWING_MIN);
  const tT = (twist - TWIST_MIN) / (TWIST_MAX - TWIST_MIN);
  const ry = 22 + Math.max(0, Math.min(1, tS)) * 38;
  const rx = 18 + Math.max(0, Math.min(1, tT)) * 32;
  return { rx, ry };
}

function displayPresetLabel(key: QuickTunePresetKey): string {
  return key === "AllAround" ? "All-Around" : key;
}

function buildModsDescription(
  stripCount: number,
  hesacoreVariant: HesacoreVariant,
  buttCap: number | null,
  activeQuickTune: QuickTunePresetKey | null,
): string {
  const parts: string[] = [];
  if (activeQuickTune != null) {
    parts.push(`Preset: ${displayPresetLabel(activeQuickTune)}`);
  }
  if (stripCount > 0) {
    parts.push(`${stripCount}× Neobadge ${NEOBADGE_STRIP.massGrams}g`);
  }
  if (hesacoreVariant === "white") parts.push("Hesacore White 16g");
  if (hesacoreVariant === "carbon") parts.push("Hesacore Carbon 14g");
  if (buttCap != null) {
    parts.push(
      `Butt cap ${buttCap}g (−${REFINED_FACTORY_BUTT_CAP_GRAMS}g factory)`,
    );
  }
  if (parts.length === 0) {
    return "Stock — Honolulu J2FC+ with factory butt cap, no lead";
  }
  return parts.join("; ");
}

/**
 * Default: Honolulu J2FC+ stock (no mods, factory 2g cap included in catalog mass).
 * USAP Legal badge shows when dimensions pass and no illegal surface lead.
 */
export function PaddleLab(): React.ReactElement {
  const [layout, setLayout] = useState({ w: 1, h: 1 });
  const [strips, setStrips] = useState<StripMark[]>([]);
  const [hesacoreVariant, setHesacoreVariant] = useState<HesacoreVariant>(null);
  const [buttCapG, setButtCapG] = useState<number | null>(null);
  const [upaAProMode, setUpaAProMode] = useState(false);
  const [compareMode, setCompareMode] = useState(false);
  const [activeQuickTune, setActiveQuickTune] =
    useState<QuickTunePresetKey | null>(null);
  const [hoverQuickTune, setHoverQuickTune] =
    useState<QuickTunePresetKey | null>(null);
  const [selectedTourProId, setSelectedTourProId] = useState<string | null>(
    null,
  );

  const paddleCaptureRef = useRef<View>(null);
  const presetSaltRef = useRef(0);

  const geom = useMemo(() => paddleGeometry(lengthMm, widthMm), []);

  const quickTuneOrder = useMemo(
    (): QuickTunePresetKey[] => [
      "Power",
      "Stability",
      "AllAround",
      "Speed",
    ],
    [],
  );

  const { groups: tourGroups, solo: tourSolo } = useMemo(
    () => partitionProTourBenchmarks(),
    [],
  );
  const tourGroupEntries = useMemo(
    () =>
      Array.from(tourGroups.entries()).sort((a, b) =>
        (a[1][0]?.groupLabel ?? "").localeCompare(b[1][0]?.groupLabel ?? ""),
      ),
    [tourGroups],
  );

  const selectedTourPro = useMemo(
    () => findProTourBenchmark(selectedTourProId),
    [selectedTourProId],
  );

  const onSvgLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setLayout({ w: width, h: height });
  }, []);

  const leadModifications: Modification[] = useMemo(
    () =>
      strips.map((s) => ({
        massGrams: NEOBADGE_STRIP.massGrams,
        attachmentPointFromButtMm: lengthMm - s.yMm,
        lateralOffsetMm: s.xMm - geom.cxMm,
      })),
    [strips, geom.cxMm],
  );

  const allModifications = useMemo(() => {
    const m: Modification[] = [...leadModifications];
    const hes = hesacoreModification(hesacoreVariant);
    if (hes) m.push(hes);
    if (buttCapG != null) m.push(buttCapModification(buttCapG));
    return m;
  }, [leadModifications, hesacoreVariant, buttCapG]);

  const physics = useMemo(
    () =>
      calculatePaddlePhysics(DEFAULT_BASE_PADDLE, allModifications, {
        replaceFactoryButtCapGrams:
          buttCapG != null ? REFINED_FACTORY_BUTT_CAP_GRAMS : 0,
      }),
    [allModifications, buttCapG],
  );

  const stockPhysics = useMemo(
    () =>
      calculatePaddlePhysics(DEFAULT_BASE_PADDLE, [], {
        replaceFactoryButtCapGrams: 0,
      }),
    [],
  );

  const ratings = useMemo(
    () => getPerformanceRatings(physics, RATING_CALIBRATION),
    [physics],
  );

  const stockRatings = useMemo(
    () => getPerformanceRatings(stockPhysics, RATING_CALIBRATION),
    [stockPhysics],
  );

  const baselineRatings = useMemo(() => {
    if (selectedTourPro != null) {
      return {
        power: selectedTourPro.powerRating,
        handSpeed: selectedTourPro.handSpeedRating,
        stability: selectedTourPro.stabilityRating,
      };
    }
    return stockRatings;
  }, [selectedTourPro, stockRatings]);

  const illegalSurfaceLead = useMemo(
    () => strips.some((s) => s.illegalSurface),
    [strips],
  );

  const modsDescription = useMemo(
    () =>
      buildModsDescription(
        strips.length,
        hesacoreVariant,
        buttCapG,
        activeQuickTune,
      ),
    [strips.length, hesacoreVariant, buttCapG, activeQuickTune],
  );

  const ghostPresetForOverlay = hoverQuickTune ?? activeQuickTune;
  const quickTuneGhostStrips = useMemo(
    () => ghostPositionsForPreset(ghostPresetForOverlay, geom),
    [ghostPresetForOverlay, geom],
  );

  const tourProGhostStrips = useMemo(() => {
    if (selectedTourPro == null) return [];
    return ghostStripsFromClockHours(
      selectedTourPro.ghostTape.hours,
      geom,
      "tourPro",
    );
  }, [selectedTourPro, geom]);

  const mergedGhostStrips = useMemo(
    () => [...quickTuneGhostStrips, ...tourProGhostStrips],
    [quickTuneGhostStrips, tourProGhostStrips],
  );

  const highSwingWarning = isSwingWeightHighWarningKgCm2(
    physics.swingWeightKgMm2,
  );

  const summaryText = useMemo(
    () =>
      formatBuildSummaryText({
        paddleLabel: DEFAULT_PADDLE_LIBRARY.label,
        physics,
        ratings,
        modsDescription,
      }),
    [physics, ratings, modsDescription],
  );

  const { rx: heatRx, ry: heatRy } = heatRadii(
    physics.swingWeightKgMm2,
    physics.twistWeightKgMm2,
  );

  const applyQuickTunePreset = useCallback(
    (key: QuickTunePresetKey) => {
      presetSaltRef.current += 1;
      const salt = presetSaltRef.current;
      const cfg = PRESET_MODS[key];
      setStrips(stripMarksFromPreset(key, geom, salt));
      setButtCapG(cfg.buttCapGrams);
      setHesacoreVariant(cfg.hesacore);
      setActiveQuickTune(key);
    },
    [geom],
  );

  const handlePress = useCallback(
    (locationX: number, locationY: number) => {
      const { w, h } = layout;
      if (w <= 0 || h <= 0) return;
      const xMm = (locationX / w) * widthMm;
      const yMm = (locationY / h) * lengthMm;
      if (!isInsidePaddle(xMm, yMm, geom)) return;
      const legal = isLegalLeadTapePlacement(xMm, yMm, geom);
      setActiveQuickTune(null);
      setStrips((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${prev.length}`,
          xMm,
          yMm,
          illegalSurface: !legal,
        },
      ]);
    },
    [layout, geom],
  );

  const shareBuild = useCallback(async () => {
    let imageNote = "";
    try {
      const uri = await captureRef(paddleCaptureRef, {
        format: "png",
        quality: 0.92,
        result: "tmpfile",
      });
      if (uri) {
        imageNote =
          Platform.OS === "ios"
            ? ""
            : `\n\n[Paddle image file: ${uri}]`;
        if (Platform.OS === "ios") {
          await Share.share({
            title: "Paddle Forge build",
            message: summaryText,
            url: uri,
          });
          return;
        }
      }
    } catch {
      /* fall through to text-only share */
    }
    await Share.share({
      title: "Paddle Forge build",
      message: summaryText + imageNote,
    });
  }, [summaryText]);

  const copyBuild = useCallback(() => {
    try {
      Clipboard.setString(summaryText);
      Alert.alert("Copied", "Build spec copied to clipboard.");
    } catch {
      Alert.alert("Copy failed", "Clipboard is unavailable.");
    }
  }, [summaryText]);

  const capOptions = [3, 5, 6, 10, 15, 20] as const;

  const massOz = gramsToOunces(physics.staticWeightGrams);
  const balanceIn = balanceMmToInchesFromButt(physics.balanceFromButtMm);
  const swCm2 = swingKgMm2ToKgCm2(physics.swingWeightKgMm2);
  const twCm2 = twistKgMm2ToKgCm2(physics.twistWeightKgMm2);

  return (
    <View style={styles.root}>
      <View style={styles.canvasColumn}>
        <Text style={styles.title}>{DEFAULT_PADDLE_LIBRARY.label}</Text>
        <Text style={styles.subtitle}>
          {lengthMm}×{widthMm} mm · Tap to place Neobadge strips. Edge guard +
          handle only for tournament surface rules.
        </Text>
        <Pressable
          onPress={(e) =>
            handlePress(
              e.nativeEvent.locationX,
              e.nativeEvent.locationY,
            )}
          style={styles.svgPressable}
        >
          <View onLayout={onSvgLayout} style={styles.svgWrap}>
            <View
              ref={paddleCaptureRef}
              collapsable={false}
              style={styles.captureTarget}
            >
              <PaddleSvgView
                geom={geom}
                lengthMm={lengthMm}
                widthMm={widthMm}
                physics={physics}
                heatRx={heatRx}
                heatRy={heatRy}
                hesacoreVariant={hesacoreVariant}
                strips={strips}
                ghostStrips={mergedGhostStrips}
                buttCapActive={buttCapG != null}
              />
            </View>
          </View>
        </Pressable>
      </View>

      <View style={styles.sidebar}>
        <Text style={styles.sideHeading}>Review &amp; compare</Text>

        <Text style={styles.quickTuneLabel}>Tour Pro Benchmark</Text>
        <Text style={styles.tourBenchHint}>
          Target B = stock or selected pro. Cyan dashed ghosts show their tape
          pattern.
        </Text>
        <View style={styles.proTourChipRow}>
          <Pressable
            style={[
              styles.proTourChip,
              selectedTourProId == null && styles.proTourChipSelected,
            ]}
            onPress={() => setSelectedTourProId(null)}
          >
            <Text style={styles.proTourChipText}>Stock J2FC+</Text>
          </Pressable>
        </View>
        {tourGroupEntries.map(([gid, pros]) => (
          <View key={gid} style={styles.proTourGroup}>
            <Text style={styles.proTourGroupLabel}>
              {pros[0]?.groupLabel ?? gid}
            </Text>
            <View style={styles.proTourChipRow}>
              {pros.map((p) => (
                <Pressable
                  key={p.id}
                  style={[
                    styles.proTourChip,
                    selectedTourProId === p.id && styles.proTourChipSelected,
                  ]}
                  onPress={() =>
                    setSelectedTourProId((cur) =>
                      cur === p.id ? null : p.id,
                    )}
                >
                  <Text style={styles.proTourChipText}>{p.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ))}
        <View style={styles.proTourChipRow}>
          {tourSolo.map((p) => (
            <Pressable
              key={p.id}
              style={[
                styles.proTourChip,
                selectedTourProId === p.id && styles.proTourChipSelected,
              ]}
              onPress={() =>
                setSelectedTourProId((cur) => (cur === p.id ? null : p.id))
              }
            >
              <Text style={styles.proTourChipText}>{p.label}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.quickTuneLabel}>Quick-Tune presets</Text>
        <View style={styles.presetChipRow}>
          {quickTuneOrder.map((presetKey) => (
            <Pressable
              key={presetKey}
              style={[
                styles.presetChip,
                activeQuickTune === presetKey && styles.presetChipSelected,
              ]}
              onPress={() => applyQuickTunePreset(presetKey)}
              onHoverIn={() => setHoverQuickTune(presetKey)}
              onHoverOut={() =>
                setHoverQuickTune((h) =>
                  h === presetKey ? null : h,
                )}
            >
              <Text style={styles.presetChipText}>
                {displayPresetLabel(presetKey)}
              </Text>
            </Pressable>
          ))}
        </View>

        {highSwingWarning && (
          <View style={styles.highSwingBanner}>
            <Text style={styles.highSwingIcon} accessibilityLabel="warning">
              ⚠
            </Text>
            <Text style={styles.highSwingCopy}>
              Warning: High Swing Weight (paddle swing weight {""}
              {">"}
              {""} {LAB_HIGH_SWING_WARNING_THRESHOLD_KG_CM2} kg·cm²).
            </Text>
          </View>
        )}

        <Pressable
          style={[styles.toggle, compareMode && styles.toggleCompare]}
          onPress={() => setCompareMode((v) => !v)}
        >
          <Text style={styles.toggleText}>
            A/B compare {compareMode ? "ON" : "OFF"}
          </Text>
        </Pressable>

        {compareMode ? (
          <View style={styles.compareBlock}>
            <Text style={styles.compareCaption}>
              (A) Your build · (B){" "}
              {selectedTourPro != null
                ? selectedTourPro.label
                : "Stock J2FC+"}
            </Text>
            <BenchmarkBarRow
              label="Power"
              benchmark={baselineRatings.power}
              build={ratings.power}
            />
            <CompareMetricRow
              label="Hand speed"
              baseline={baselineRatings.handSpeed}
              mod={ratings.handSpeed}
              baselineTitleShort={
                selectedTourPro != null
                  ? selectedTourPro.label.split(" ")[0] ?? "Pro"
                  : "Stock"
              }
              showDelta
            />
            <BenchmarkBarRow
              label="Stability"
              benchmark={baselineRatings.stability}
              build={ratings.stability}
            />
          </View>
        ) : (
          <>
            <Text style={[styles.sideHeading, styles.mtSm]}>Performance</Text>
            <StatRow label="Power" value={ratings.power} />
            <StatRow label="Hand speed" value={ratings.handSpeed} />
            <StatRow label="Stability" value={ratings.stability} />
          </>
        )}

        <Text style={[styles.sideHeading, styles.mt]}>Spec sheet</Text>
        <View style={styles.specCard}>
          <SpecLine
            label="Total mass"
            value={`${physics.staticWeightGrams.toFixed(1)} g (${massOz.toFixed(2)} oz)`}
          />
          <SpecLine
            label="Balance point"
            value={`${balanceIn.toFixed(3)} in from butt`}
          />
          <SpecLine
            label="Swing weight"
            value={`${swCm2.toFixed(1)} kg·cm²`}
          />
          <SpecLine
            label="Twist weight"
            value={`${twCm2.toFixed(2)} kg·cm²`}
          />
        </View>

        <Text style={[styles.sideHeading, styles.mt]}>Build</Text>
        <Text style={styles.metricSmall}>{modsDescription}</Text>
        <Text style={styles.metricSmall}>
          Static {physics.staticWeightGrams.toFixed(1)} g · Balance{" "}
          {physics.balanceFromButtMm.toFixed(1)} mm
        </Text>
        <Text style={styles.metricSmall}>
          SW {Math.round(physics.swingWeightKgMm2 / 10_000)} kg·cm² · TW{" "}
          {(physics.twistWeightKgMm2 / 10_000).toFixed(2)} kg·cm²
        </Text>
        {buttCapG != null && (
          <Text style={styles.metricSmall}>
            Butt cap: −{REFINED_FACTORY_BUTT_CAP_GRAMS} g factory +{" "}
            {buttCapG} g weighted
          </Text>
        )}

        <View style={styles.shareRow}>
          <Pressable style={styles.shareBtn} onPress={shareBuild}>
            <Text style={styles.shareBtnText}>Share build</Text>
          </Pressable>
          <Pressable style={styles.copyBtn} onPress={copyBuild}>
            <Text style={styles.copyBtnText}>Copy spec</Text>
          </Pressable>
        </View>
        <Text style={styles.shareHint}>
          Share captures the paddle preview (PNG on iOS when supported) and
          includes ratings in the message.
        </Text>

        <Text style={styles.capLabel}>Hesacore (exclusive)</Text>
        <View style={styles.capRow}>
          <Pressable
            style={[
              styles.capChip,
              hesacoreVariant === "white" && styles.capChipOn,
            ]}
            onPress={() => {
              setActiveQuickTune(null);
              setHesacoreVariant((v) => (v === "white" ? null : "white"));
            }}
          >
            <Text style={styles.capChipText}>White 16g</Text>
          </Pressable>
          <Pressable
            style={[
              styles.capChip,
              hesacoreVariant === "carbon" && styles.capChipOn,
            ]}
            onPress={() => {
              setActiveQuickTune(null);
              setHesacoreVariant((v) => (v === "carbon" ? null : "carbon"));
            }}
          >
            <Text style={styles.capChipText}>Carbon 14g</Text>
          </Pressable>
        </View>

        <Pressable
          style={[styles.toggle, upaAProMode && styles.toggleUpa]}
          onPress={() => setUpaAProMode((v) => !v)}
        >
          <Text style={styles.toggleText}>
            UPA-A (Pro / PPA–MLP) {upaAProMode ? "ON" : "OFF"}
          </Text>
        </Pressable>

        <Text style={styles.capLabel}>Butt cap (Cap Weights)</Text>
        <View style={styles.capRow}>
          {capOptions.map((g) => (
            <Pressable
              key={g}
              style={[
                styles.capChip,
                buttCapG === g && styles.capChipOn,
              ]}
              onPress={() => {
                setActiveQuickTune(null);
                setButtCapG((cur) => (cur === g ? null : g));
              }}
            >
              <Text style={styles.capChipText}>{g}g</Text>
            </Pressable>
          ))}
        </View>

        <TournamentLegality
          lengthMm={lengthMm}
          widthMm={widthMm}
          illegalSurfaceLead={illegalSurfaceLead}
          upaAProMode={upaAProMode}
        />

        <Pressable
          style={styles.clearBtn}
          onPress={() => {
            setStrips([]);
            setActiveQuickTune(null);
          }}
        >
          <Text style={styles.clearBtnText}>Clear lead strips</Text>
        </Pressable>
      </View>
    </View>
  );
}

function BenchmarkBarRow({
  label,
  benchmark,
  build,
}: {
  label: string;
  benchmark: number;
  build: number;
}): React.ReactElement {
  const beat = build > benchmark + 0.02;
  const delta = build - benchmark;
  const deltaColor =
    delta > 0.02 ? "#22c55e" : delta < -0.02 ? "#ef4444" : "#94a3b8";
  const pct = (v: number) =>
    `${Math.min(100, Math.max(0, (v / 10) * 100))}%`;

  return (
    <View style={styles.compareRow}>
      <Text style={styles.compareLabel}>{label}</Text>
      <View style={[styles.benchBarShell, beat && styles.benchBarGoldGlow]}>
        <View style={styles.benchBarTrack}>
          <View style={[styles.benchBarFill, { width: pct(build) }]} />
          <View
            style={[styles.benchBarVLine, { left: pct(benchmark) }]}
          />
        </View>
        <View style={styles.benchBarFooter}>
          <Text style={styles.benchBarTiny}>You {build.toFixed(1)}</Text>
          <Text style={styles.benchBarTiny}>B {benchmark.toFixed(1)}</Text>
          <Text style={[styles.benchBarDelta, { color: deltaColor }]}>
            {formatDelta(delta)}
          </Text>
        </View>
      </View>
    </View>
  );
}

function CompareMetricRow({
  label,
  baseline,
  mod,
  baselineTitleShort,
  showDelta,
}: {
  label: string;
  baseline: number;
  mod: number;
  baselineTitleShort: string;
  showDelta: boolean;
}): React.ReactElement {
  const delta = mod - baseline;
  const deltaColor =
    delta > 0.02 ? "#22c55e" : delta < -0.02 ? "#ef4444" : "#94a3b8";
  const barH = 56;
  const maxH = 52;

  return (
    <View style={styles.compareRow}>
      <Text style={styles.compareLabel}>{label}</Text>
      <View style={styles.compareBars}>
        <View style={styles.compareCol}>
          <Text style={styles.compareColTitle}>
            B {baselineTitleShort}
          </Text>
          <View style={[styles.barTrack, { height: barH }]}>
            <View
              style={[
                styles.barFillStock,
                { height: Math.max(4, (baseline / 10) * maxH) },
              ]}
            />
          </View>
          <Text style={styles.compareNum}>{baseline.toFixed(1)}</Text>
        </View>
        <View style={styles.compareCol}>
          <Text style={styles.compareColTitle}>A Build</Text>
          <View style={[styles.barTrack, { height: barH }]}>
            <View
              style={[
                styles.barFillMod,
                { height: Math.max(4, (mod / 10) * maxH) },
              ]}
            />
          </View>
          <Text style={styles.compareNum}>{mod.toFixed(1)}</Text>
        </View>
        {showDelta && (
          <Text style={[styles.deltaText, { color: deltaColor }]}>
            {formatDelta(delta)}
          </Text>
        )}
      </View>
    </View>
  );
}

function SpecLine({
  label,
  value,
}: {
  label: string;
  value: string;
}): React.ReactElement {
  return (
    <View style={styles.specLine}>
      <Text style={styles.specLabel}>{label}</Text>
      <Text style={styles.specValue}>{value}</Text>
    </View>
  );
}

function StatRow({
  label,
  value,
}: {
  label: string;
  value: number;
}): React.ReactElement {
  return (
    <View style={styles.statRow}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value.toFixed(1)} / 10</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: "row",
    flexWrap: "wrap",
    backgroundColor: "#0b0f14",
    minHeight: 480,
  },
  canvasColumn: {
    flex: 1,
    minWidth: 260,
    padding: 16,
  },
  title: {
    color: "#f1f5f9",
    fontSize: 20,
    fontWeight: "700",
  },
  subtitle: {
    color: "#94a3b8",
    fontSize: 13,
    marginTop: 4,
    marginBottom: 12,
  },
  svgPressable: {
    flex: 1,
    minHeight: 420,
    maxHeight: 560,
  },
  svgWrap: {
    flex: 1,
    width: "100%",
    minHeight: 400,
  },
  captureTarget: {
    flex: 1,
    width: "100%",
    minHeight: 400,
    backgroundColor: "#0b0f14",
  },
  sidebar: {
    width: 300,
    padding: 16,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: "#334155",
    backgroundColor: "#111827",
  },
  sideHeading: {
    color: "#e2e8f0",
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 8,
  },
  quickTuneLabel: {
    color: "#94a3b8",
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 8,
    marginTop: 4,
  },
  presetChipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 10,
  },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: "#1e293b",
    borderWidth: 1,
    borderColor: "#475569",
  },
  presetChipSelected: {
    borderColor: "#f59e0b",
    backgroundColor: "#431407",
  },
  presetChipText: {
    color: "#fde68a",
    fontSize: 12,
    fontWeight: "700",
  },
  tourBenchHint: {
    color: "#64748b",
    fontSize: 10,
    lineHeight: 14,
    marginBottom: 8,
  },
  proTourGroup: { marginBottom: 10 },
  proTourGroupLabel: {
    color: "#a5b4fc",
    fontSize: 11,
    fontWeight: "700",
    marginBottom: 6,
  },
  proTourChipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 8,
  },
  proTourChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: "#1e1b4b",
    borderWidth: 1,
    borderColor: "#4338ca",
  },
  proTourChipSelected: {
    borderColor: "#fbbf24",
    backgroundColor: "#422006",
  },
  proTourChipText: {
    color: "#e0e7ff",
    fontSize: 11,
    fontWeight: "600",
  },
  benchBarShell: {
    marginBottom: 4,
  },
  benchBarGoldGlow: {
    padding: 3,
    borderRadius: 8,
    backgroundColor: "rgba(251, 191, 36, 0.12)",
    shadowColor: "#fbbf24",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.75,
    shadowRadius: 8,
    elevation: 6,
  },
  benchBarTrack: {
    height: 22,
    width: "100%",
    backgroundColor: "#1e293b",
    borderRadius: 6,
    overflow: "hidden",
    position: "relative",
  },
  benchBarFill: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: "#0ea5e9",
    borderRadius: 6,
  },
  benchBarVLine: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 0,
    borderLeftWidth: 2,
    borderLeftColor: "#22d3ee",
    borderStyle: "dotted",
    marginLeft: -1,
  },
  benchBarFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
    paddingRight: 4,
  },
  benchBarTiny: { color: "#64748b", fontSize: 10 },
  benchBarDelta: { fontSize: 12, fontWeight: "800" },
  highSwingBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    marginBottom: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#b45309",
    backgroundColor: "#451a03",
  },
  highSwingIcon: { fontSize: 18 },
  highSwingCopy: {
    flex: 1,
    color: "#fed7aa",
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 16,
  },
  mt: { marginTop: 16 },
  mtSm: { marginTop: 10 },
  statRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  statLabel: { color: "#94a3b8", fontSize: 15 },
  statValue: { color: "#38bdf8", fontSize: 15, fontWeight: "600" },
  metricSmall: {
    color: "#64748b",
    fontSize: 12,
    marginBottom: 4,
  },
  specCard: {
    backgroundColor: "#0f172a",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#334155",
    padding: 10,
    gap: 8,
  },
  specLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  specLabel: { color: "#94a3b8", fontSize: 13, flex: 1 },
  specValue: {
    color: "#f1f5f9",
    fontSize: 13,
    fontWeight: "600",
    textAlign: "right",
    flex: 1.2,
  },
  compareBlock: {
    marginTop: 8,
    marginBottom: 8,
    padding: 10,
    backgroundColor: "#0f172a",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#334155",
  },
  compareCaption: {
    color: "#64748b",
    fontSize: 11,
    marginBottom: 10,
  },
  compareRow: { marginBottom: 14 },
  compareLabel: {
    color: "#cbd5e1",
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 6,
  },
  compareBars: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
  },
  compareCol: { flex: 1, alignItems: "center" },
  compareColTitle: { color: "#64748b", fontSize: 10, marginBottom: 4 },
  barTrack: {
    width: "100%",
    backgroundColor: "#1e293b",
    borderRadius: 4,
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  barFillStock: {
    width: "100%",
    backgroundColor: "#475569",
    borderRadius: 4,
  },
  barFillMod: {
    width: "100%",
    backgroundColor: "#0ea5e9",
    borderRadius: 4,
  },
  compareNum: {
    color: "#e2e8f0",
    fontSize: 11,
    marginTop: 4,
    fontWeight: "600",
  },
  deltaText: {
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 10,
    minWidth: 44,
    textAlign: "right",
  },
  toggle: {
    marginTop: 12,
    padding: 12,
    borderRadius: 8,
    backgroundColor: "#1e293b",
    borderWidth: 1,
    borderColor: "#334155",
  },
  toggleCompare: {
    borderColor: "#a855f7",
    backgroundColor: "#3b0764",
  },
  toggleOn: {
    borderColor: "#38bdf8",
    backgroundColor: "#0c4a6e",
  },
  toggleUpa: {
    borderColor: "#818cf8",
    backgroundColor: "#312e81",
  },
  toggleText: { color: "#e2e8f0", textAlign: "center", fontWeight: "600" },
  shareRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
  },
  shareBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: "#14532d",
    borderWidth: 1,
    borderColor: "#22c55e",
  },
  shareBtnText: {
    color: "#ecfdf5",
    textAlign: "center",
    fontWeight: "700",
  },
  copyBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: "#1e3a5f",
    borderWidth: 1,
    borderColor: "#38bdf8",
  },
  copyBtnText: {
    color: "#e0f2fe",
    textAlign: "center",
    fontWeight: "700",
  },
  shareHint: {
    color: "#64748b",
    fontSize: 10,
    marginTop: 6,
    lineHeight: 14,
  },
  capLabel: {
    color: "#94a3b8",
    fontSize: 13,
    marginTop: 16,
    marginBottom: 8,
  },
  capRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  capChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: "#1e293b",
    borderWidth: 1,
    borderColor: "#334155",
  },
  capChipOn: {
    borderColor: "#d4af37",
    backgroundColor: "#422006",
  },
  capChipText: { color: "#e2e8f0", fontSize: 13 },
  clearBtn: {
    marginTop: 12,
    padding: 10,
    borderRadius: 8,
    backgroundColor: "#450a0a",
    borderWidth: 1,
    borderColor: "#7f1d1d",
  },
  clearBtnText: { color: "#fecaca", textAlign: "center", fontWeight: "600" },
});
