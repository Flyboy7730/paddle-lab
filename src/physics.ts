/**
 * Paddle mass properties and performance-style ratings.
 * Inertias are in kg·mm²; divide by 10⁴ to convert to kg·cm² (common racquet/swingweight units).
 */

/** Pickleball swing-weight pivot: 2 in from butt cap. */
export const DEFAULT_SWING_PIVOT_FROM_BUTT_MM = 50.8;

/**
 * Refined factory butt-cap mass included in typical catalog static weights before
 * installing a weighted replacement cap.
 */
export const REFINED_FACTORY_BUTT_CAP_GRAMS = 2;

/** Approximate longitudinal position of that factory cap (mm from butt) for inertia adjustment. */
export const REFINED_FACTORY_BUTT_CAP_POSITION_FROM_BUTT_MM = 8;

export interface BasePaddle {
  massGrams: number;
  centerOfMassFromButtMm: number;
  /** About an axis through the paddle COM, perpendicular to the paddle plane (in-plane swing). */
  swingInertiaAboutComKgMm2: number;
  /** About the longitudinal axis through the COM (face roll / twist). */
  twistInertiaAboutComKgMm2: number;
}

export interface Modification {
  massGrams: number;
  attachmentPointFromButtMm: number;
  swingInertiaAboutOwnCgKgMm2?: number;
  twistInertiaAboutOwnCgKgMm2?: number;
  /** Perpendicular distance from the longitudinal centerline; used for twist (default 0). */
  lateralOffsetMm?: number;
}

export interface PhysicsOptions {
  /** Distance from butt to swing axis; defaults to {@link DEFAULT_SWING_PIVOT_FROM_BUTT_MM}. */
  customPivotMm?: number;
  /**
   * When a weighted butt cap replaces the factory cap, subtract this mass from the
   * catalog base static weight (base is usually spec'd including the factory cap).
   */
  replaceFactoryButtCapGrams?: number;
  /**
   * Longitudinal position of the factory cap being removed (mm from butt), for removing
   * its point-mass contribution to swing inertia about the base COM. Defaults to
   * {@link REFINED_FACTORY_BUTT_CAP_POSITION_FROM_BUTT_MM}.
   */
  factoryButtCapPositionFromButtMm?: number;
}

export interface PaddlePhysicsResult {
  staticWeightGrams: number;
  balanceFromButtMm: number;
  swingWeightKgMm2: number;
  twistWeightKgMm2: number;
}

export interface PerformanceCalibration {
  swingWeightMinKgMm2: number;
  swingWeightMaxKgMm2: number;
  twistWeightMinKgMm2: number;
  twistWeightMaxKgMm2: number;
}

export interface PerformanceRatings {
  /** 0–10; increases with swing weight. */
  power: number;
  /** 0–10; decreases as swing weight increases. */
  handSpeed: number;
  /** 0–10; increases with twist weight. */
  stability: number;
}

/** Warn in lab tooling when modeled swing weight exceeds typical comfortable range (catalog kg·cm²). */
export const LAB_HIGH_SWING_WARNING_THRESHOLD_KG_CM2 = 130;

/** True if pivot swing weight is strictly above {@link LAB_HIGH_SWING_WARNING_THRESHOLD_KG_CM2}. */
export function isSwingWeightHighWarningKgCm2(
  swingWeightKgMm2: number,
): boolean {
  return swingWeightKgMm2 / 10_000 > LAB_HIGH_SWING_WARNING_THRESHOLD_KG_CM2 + 1e-9;
}

/** Broad pickleball-scale defaults for linear 0–10 mapping until tuned with real data. */
export const DEFAULT_PERFORMANCE_CALIBRATION: PerformanceCalibration = {
  swingWeightMinKgMm2: 200_000,
  swingWeightMaxKgMm2: 450_000,
  twistWeightMinKgMm2: 15_000,
  twistWeightMaxKgMm2: 45_000,
};

function gramsToKg(grams: number): number {
  return grams / 1000;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function linearRating(
  value: number,
  min: number,
  max: number,
): number {
  if (max <= min) return 5;
  const t = (value - min) / (max - min);
  return clamp(10 * t, 0, 10);
}

/**
 * Merges a base paddle with modifications and computes static weight, balance,
 * swing weight about the grip pivot (parallel axis theorem), and twist weight.
 */
export function calculatePaddlePhysics(
  base: BasePaddle,
  modifications: Modification[],
  options?: PhysicsOptions,
): PaddlePhysicsResult {
  const pivotMm = options?.customPivotMm ?? DEFAULT_SWING_PIVOT_FROM_BUTT_MM;
  const replaceCapG = Math.max(0, options?.replaceFactoryButtCapGrams ?? 0);
  const factoryCapPosMm =
    options?.factoryButtCapPositionFromButtMm ??
    REFINED_FACTORY_BUTT_CAP_POSITION_FROM_BUTT_MM;

  const baseMassG = base.massGrams - replaceCapG;
  if (baseMassG <= 0) {
    throw new Error("Base paddle mass after factory cap replacement must be positive.");
  }

  let totalMassG = baseMassG;
  for (const m of modifications) {
    totalMassG += m.massGrams;
  }

  if (totalMassG <= 0) {
    throw new Error("Total paddle mass must be positive.");
  }

  const xComMm =
    (baseMassG * base.centerOfMassFromButtMm +
      modifications.reduce(
        (acc, mod) => acc + mod.massGrams * mod.attachmentPointFromButtMm,
        0,
      )) /
    totalMassG;

  const baseKg = gramsToKg(baseMassG);
  const dxBase = base.centerOfMassFromButtMm - xComMm;
  let baseSwingAboutBaseCom = base.swingInertiaAboutComKgMm2;
  if (replaceCapG > 0) {
    const mCapKg = gramsToKg(replaceCapG);
    const dCap = factoryCapPosMm - base.centerOfMassFromButtMm;
    baseSwingAboutBaseCom -= mCapKg * dCap * dCap;
  }
  let swingAboutCom = baseSwingAboutBaseCom + baseKg * dxBase * dxBase;

  let twistTotal = base.twistInertiaAboutComKgMm2;

  for (const mod of modifications) {
    const mG = mod.massGrams;
    const mKg = gramsToKg(mG);
    const xi = mod.attachmentPointFromButtMm;
    const dx = xi - xComMm;
    const ownSwing = mod.swingInertiaAboutOwnCgKgMm2 ?? 0;
    swingAboutCom += ownSwing + mKg * dx * dx;

    const lateralMm = mod.lateralOffsetMm ?? 0;
    const ownTwist = mod.twistInertiaAboutOwnCgKgMm2 ?? 0;
    twistTotal += ownTwist + mKg * lateralMm * lateralMm;
  }

  const totalKg = gramsToKg(totalMassG);
  const dxPivot = xComMm - pivotMm;
  const swingAtPivot = swingAboutCom + totalKg * dxPivot * dxPivot;

  return {
    staticWeightGrams: totalMassG,
    balanceFromButtMm: xComMm,
    swingWeightKgMm2: swingAtPivot,
    twistWeightKgMm2: twistTotal,
  };
}

/**
 * Maps physics metrics to 0–10 scores using linear interpolation and clamping.
 * Power and stability rise with their respective weights; hand speed falls as swing weight rises.
 */
export function getPerformanceRatings(
  physics: PaddlePhysicsResult,
  calibration?: Partial<PerformanceCalibration>,
): PerformanceRatings {
  const c: PerformanceCalibration = {
    ...DEFAULT_PERFORMANCE_CALIBRATION,
    ...calibration,
  };

  const power = linearRating(
    physics.swingWeightKgMm2,
    c.swingWeightMinKgMm2,
    c.swingWeightMaxKgMm2,
  );

  const handSpeed = 10 - power;

  const stability = linearRating(
    physics.twistWeightKgMm2,
    c.twistWeightMinKgMm2,
    c.twistWeightMaxKgMm2,
  );

  return { power, handSpeed, stability };
}
