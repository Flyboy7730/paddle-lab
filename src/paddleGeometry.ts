/**
 * Shared paddle outline (face + handle) for lab SVG and legality checks.
 * Handle length is a silhouette estimate, not from catalog.
 */

export const HANDLE_LENGTH_FRAC = 0.28;
export const HANDLE_WIDTH_FRAC = 0.38;
/** Band measured inward from the outer perimeter treated as edge-guard zone (mm). */
export const EDGE_GUARD_BAND_MM = 9;

export type LeadTapeZone = "edgeGuard" | "handle" | "playingSurface";

type Segment = [[number, number], [number, number]];

export function paddleGeometry(lengthMm: number, widthMm: number) {
  const faceHeightMm = lengthMm * (1 - HANDLE_LENGTH_FRAC);
  const handleWidthMm = widthMm * HANDLE_WIDTH_FRAC;
  const cxMm = widthMm / 2;
  const hl = cxMm - handleWidthMm / 2;
  const hr = cxMm + handleWidthMm / 2;

  const outerSegments: Segment[] = [
    [[0, 0], [widthMm, 0]],
    [[widthMm, 0], [widthMm, faceHeightMm]],
    [[widthMm, faceHeightMm], [hr, faceHeightMm]],
    [[hr, faceHeightMm], [hr, lengthMm]],
    [[hr, lengthMm], [hl, lengthMm]],
    [[hl, lengthMm], [hl, faceHeightMm]],
    [[hl, faceHeightMm], [0, faceHeightMm]],
    [[0, faceHeightMm], [0, 0]],
  ];

  return { lengthMm, widthMm, faceHeightMm, handleWidthMm, cxMm, hl, hr, outerSegments };
}

function distPointToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const apx = px - ax;
  const apy = py - ay;
  const ab2 = abx * abx + aby * aby;
  let t = ab2 > 0 ? (apx * abx + apy * aby) / ab2 : 0;
  t = Math.max(0, Math.min(1, t));
  const qx = ax + t * abx;
  const qy = ay + t * aby;
  return Math.hypot(px - qx, py - qy);
}

export function minDistToOuterEdge(
  px: number,
  py: number,
  geom: ReturnType<typeof paddleGeometry>,
): number {
  let d = Infinity;
  for (const [[ax, ay], [bx, by]] of geom.outerSegments) {
    d = Math.min(d, distPointToSegment(px, py, ax, ay, bx, by));
  }
  return d;
}

export function isInsideFace(
  px: number,
  py: number,
  geom: ReturnType<typeof paddleGeometry>,
): boolean {
  return (
    px >= 0 &&
    px <= geom.widthMm &&
    py >= 0 &&
    py <= geom.faceHeightMm
  );
}

export function isInsideHandle(
  px: number,
  py: number,
  geom: ReturnType<typeof paddleGeometry>,
): boolean {
  return (
    px >= geom.hl &&
    px <= geom.hr &&
    py >= geom.faceHeightMm &&
    py <= geom.lengthMm
  );
}

export function isInsidePaddle(
  px: number,
  py: number,
  geom: ReturnType<typeof paddleGeometry>,
): boolean {
  return isInsideFace(px, py, geom) || isInsideHandle(px, py, geom);
}

/** Rule 3.D.5–style lab check: legal only on edge guard or handle, not playing surface. */
export function classifyLeadTapeZone(
  xMm: number,
  yMm: number,
  geom: ReturnType<typeof paddleGeometry>,
): LeadTapeZone {
  if (isInsideHandle(xMm, yMm, geom)) return "handle";
  const d = minDistToOuterEdge(xMm, yMm, geom);
  if (isInsidePaddle(xMm, yMm, geom) && d <= EDGE_GUARD_BAND_MM) {
    return "edgeGuard";
  }
  if (isInsideFace(xMm, yMm, geom)) return "playingSurface";
  if (isInsidePaddle(xMm, yMm, geom)) return "edgeGuard";
  return "playingSurface";
}

export function isLegalLeadTapePlacement(
  xMm: number,
  yMm: number,
  geom: ReturnType<typeof paddleGeometry>,
): boolean {
  const z = classifyLeadTapeZone(xMm, yMm, geom);
  return z === "handle" || z === "edgeGuard";
}

const MM_PER_IN = 25.4;

export const REGULATION_MAX_LENGTH_IN = 17;
export const REGULATION_MAX_LENGTH_PLUS_WIDTH_IN = 24;

export function mmToIn(mm: number): number {
  return mm / MM_PER_IN;
}

export function evaluateStandardSanctioningDimensions(
  lengthMm: number,
  widthMm: number,
): {
  lengthIn: number;
  widthIn: number;
  sumIn: number;
  lengthOk: boolean;
  sumOk: boolean;
} {
  const lengthIn = mmToIn(lengthMm);
  const widthIn = mmToIn(widthMm);
  const sumIn = lengthIn + widthIn;
  return {
    lengthIn,
    widthIn,
    sumIn,
    lengthOk: lengthIn <= REGULATION_MAX_LENGTH_IN + 1e-9,
    sumOk: sumIn <= REGULATION_MAX_LENGTH_PLUS_WIDTH_IN + 1e-9,
  };
}
