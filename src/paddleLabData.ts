import type { BasePaddle, Modification } from "./physics";

/** Honolulu J2FC+ from data/library.json — default lab paddle. */
export const DEFAULT_PADDLE_LIBRARY = {
  id: "honolulu-j2fc-plus",
  label: "Honolulu J2FC+",
  lengthMm: 411.5,
  widthMm: 198.1,
} as const;

export const DEFAULT_BASE_PADDLE: BasePaddle = {
  massGrams: 231,
  centerOfMassFromButtMm: 234.555,
  swingInertiaAboutComKgMm2: 1112200,
  twistInertiaAboutComKgMm2: 70000,
};

/** Neobadge Lead Strips — 3 g per 50.8 mm segment. */
export const NEOBADGE_STRIP: Pick<
  Modification,
  "massGrams" | "swingInertiaAboutOwnCgKgMm2" | "twistInertiaAboutOwnCgKgMm2"
> & { segmentLengthMm: number } = {
  massGrams: 3,
  segmentLengthMm: 50.8,
};

export const HESACORE_WHITE_MOD: Modification = {
  massGrams: 16,
  attachmentPointFromButtMm: 45,
};

export const HESACORE_CARBON_MOD: Modification = {
  massGrams: 14,
  attachmentPointFromButtMm: 45,
};

export type HesacoreVariant = null | "white" | "carbon";

export function hesacoreModification(variant: HesacoreVariant): Modification | null {
  if (variant === "white") return HESACORE_WHITE_MOD;
  if (variant === "carbon") return HESACORE_CARBON_MOD;
  return null;
}

export function buttCapModification(grams: number): Modification {
  return {
    massGrams: grams,
    attachmentPointFromButtMm: 8,
  };
}
