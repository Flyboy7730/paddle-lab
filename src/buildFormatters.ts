import type { PaddlePhysicsResult } from "./physics";
import type { PerformanceRatings } from "./physics";

const OZ_PER_GRAM = 1 / 28.349523125;
const MM_PER_IN = 25.4;

export function gramsToOunces(grams: number): number {
  return grams * OZ_PER_GRAM;
}

export function balanceMmToInchesFromButt(mm: number): number {
  return mm / MM_PER_IN;
}

export function swingKgMm2ToKgCm2(kgMm2: number): number {
  return kgMm2 / 10_000;
}

export function twistKgMm2ToKgCm2(kgMm2: number): number {
  return kgMm2 / 10_000;
}

export interface BuildSummaryInput {
  paddleLabel: string;
  physics: PaddlePhysicsResult;
  ratings: PerformanceRatings;
  modsDescription: string;
}

export function formatBuildSummaryText(input: BuildSummaryInput): string {
  const { paddleLabel, physics, ratings, modsDescription } = input;
  const g = physics.staticWeightGrams;
  const oz = gramsToOunces(g);
  const balIn = balanceMmToInchesFromButt(physics.balanceFromButtMm);
  const sw = swingKgMm2ToKgCm2(physics.swingWeightKgMm2);
  const tw = twistKgMm2ToKgCm2(physics.twistWeightKgMm2);

  return [
    `${paddleLabel} — Paddle Forge build`,
    "",
    `Total mass: ${g.toFixed(1)} g (${oz.toFixed(2)} oz)`,
    `Balance: ${balIn.toFixed(3)} in from butt`,
    `Swing weight: ${sw.toFixed(1)} kg·cm²`,
    `Twist weight: ${tw.toFixed(2)} kg·cm²`,
    "",
    `Power: ${ratings.power.toFixed(1)} / 10`,
    `Hand speed: ${ratings.handSpeed.toFixed(1)} / 10`,
    `Stability: ${ratings.stability.toFixed(1)} / 10`,
    "",
    `Mods: ${modsDescription}`,
  ].join("\n");
}

export function formatDelta(value: number, digits = 1): string {
  const s = value.toFixed(digits);
  if (value > 1e-6) return `+${s}`;
  if (value < -1e-6) return s;
  return `±${(0).toFixed(digits)}`;
}
