import {
  EDGE_GUARD_BAND_MM,
  isLegalLeadTapePlacement,
  paddleGeometry,
} from "./paddleGeometry";
import type { GhostStrip, StripMark } from "./PaddleSvgView";

export type QuickTunePresetKey =
  | "Power"
  | "Stability"
  | "AllAround"
  | "Speed";

type Geom = ReturnType<typeof paddleGeometry>;

/** Face-edge margin inward from perimeter for simulated strip centers (mm). */
const EDGE_INSET_MM = EDGE_GUARD_BAND_MM + 2;

/**
 * Map analog clock hour to a point near the paddle face perimeter
 * (ellipse from face geometric center).
 */
export function stripPositionAtClockHour(
  hourAnalog: number,
  geom: Geom,
): { xMm: number; yMm: number } {
  const h = hourAnalog === 12 ? 0 : hourAnalog % 12;
  const theta = (h / 12) * 2 * Math.PI;
  const faceCyMm = geom.faceHeightMm / 2;
  const a = Math.max(4, geom.widthMm / 2 - EDGE_INSET_MM);
  const b = Math.max(4, geom.faceHeightMm / 2 - EDGE_INSET_MM);
  return {
    xMm: geom.cxMm + a * Math.sin(theta),
    yMm: faceCyMm - b * Math.cos(theta),
  };
}

/** Preset snapshots: butt cap + Hesacore; Speed clears edge strips and loads Carbon + 10 g cap. */

export interface PresetModsEntry {
  label: QuickTunePresetKey;
  buttCapGrams: number | null;
  hesacore: null | "white" | "carbon";
  stripPoints(geom: Geom): Array<{ xMm: number; yMm: number }>;
}

/** Two Neobadge strips (~6 g) at ~12 o'clock with lateral spacing. */

function powerPoints(geom: Geom): Array<{ xMm: number; yMm: number }> {
  const p = stripPositionAtClockHour(12, geom);
  return [
    { xMm: p.xMm - 5, yMm: p.yMm },
    { xMm: p.xMm + 5, yMm: p.yMm },
  ];
}

export const PRESET_MODS: Record<QuickTunePresetKey, PresetModsEntry> = {
  Power: {
    label: "Power",
    buttCapGrams: null,
    hesacore: null,
    stripPoints: powerPoints,
  },
  Stability: {
    label: "Stability",
    buttCapGrams: null,
    hesacore: null,
    stripPoints(geom) {
      return [
        stripPositionAtClockHour(3, geom),
        stripPositionAtClockHour(9, geom),
      ];
    },
  },
  AllAround: {
    label: "AllAround",
    buttCapGrams: null,
    hesacore: null,
    stripPoints(geom) {
      return [
        stripPositionAtClockHour(10, geom),
        stripPositionAtClockHour(2, geom),
        stripPositionAtClockHour(8, geom),
        stripPositionAtClockHour(4, geom),
      ];
    },
  },
  Speed: {
    label: "Speed",
    buttCapGrams: 10,
    hesacore: "carbon",
    stripPoints: () => [],
  },
};

/** Physics/strip StripMark entities for the active build after applying a preset. */

export function stripMarksFromPreset(
  key: QuickTunePresetKey,
  geom: Geom,
  idSalt: number,
): StripMark[] {
  const points = PRESET_MODS[key].stripPoints(geom);
  return points.map((p, i) => ({
    id: `qt-${key}-${idSalt}-${i}`,
    xMm: p.xMm,
    yMm: p.yMm,
    illegalSurface: !isLegalLeadTapePlacement(p.xMm, p.yMm, geom),
  }));
}

/** Ghost overlays for hover/selected preset (same geometry as eventual strips where applicable). */

export function ghostPositionsForPreset(key: QuickTunePresetKey | null, geom: Geom) {
  if (key == null) return [];
  return PRESET_MODS[key].stripPoints(geom).map((p, i) => ({
    ...p,
    key: `ghost-${key}-${i}`,
  }));
}

/** Cyan dashed tour-guide positions from analog clock hours (same geometry as Quick-Tune). */
export function ghostStripsFromClockHours(
  hours: number[],
  geom: Geom,
  keyPrefix: string,
): GhostStrip[] {
  return hours.map((h, i) => {
    const p = stripPositionAtClockHour(h, geom);
    return {
      key: `${keyPrefix}-h${h}-i${i}`,
      xMm: p.xMm,
      yMm: p.yMm,
    };
  });
}
