import React from "react";
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  Line,
  Path,
  Pattern,
  Rect,
} from "react-native-svg";
import type { HesacoreVariant } from "./paddleLabData";
import type { PaddlePhysicsResult } from "./physics";
import { paddleGeometry } from "./paddleGeometry";

const NEOBADGE_VIS_W_MM = 14;
const NEOBADGE_VIS_H_MM = 6;

export type StripMark = {
  id: string;
  xMm: number;
  yMm: number;
  illegalSurface: boolean;
};

export type GhostStrip = {
  key: string;
  xMm: number;
  yMm: number;
};

export function paddlePathD(geom: ReturnType<typeof paddleGeometry>): string {
  const rFace = Math.min(18, geom.faceHeightMm * 0.06);
  const rHandle = 10;
  const hl = geom.hl;
  const hr = geom.hr;
  const fh = geom.faceHeightMm;
  const lm = geom.lengthMm;
  const w = geom.widthMm;
  return [
    `M ${rFace} 0`,
    `L ${w - rFace} 0`,
    `Q ${w} 0 ${w} ${rFace}`,
    `L ${w} ${fh - rFace}`,
    `Q ${w} ${fh} ${w - rFace} ${fh}`,
    `L ${hr} ${fh}`,
    `L ${hr} ${lm - rHandle}`,
    `Q ${hr} ${lm} ${hr - rHandle} ${lm}`,
    `L ${hl + rHandle} ${lm}`,
    `Q ${hl} ${lm} ${hl} ${lm - rHandle}`,
    `L ${hl} ${fh}`,
    `L ${rFace} ${fh}`,
    `Q 0 ${fh} 0 ${fh - rFace}`,
    `L 0 ${rFace}`,
    `Q 0 0 ${rFace} 0`,
    "Z",
  ].join(" ");
}

export interface PaddleSvgViewProps {
  geom: ReturnType<typeof paddleGeometry>;
  lengthMm: number;
  widthMm: number;
  physics: PaddlePhysicsResult;
  heatRx: number;
  heatRy: number;
  hesacoreVariant: HesacoreVariant;
  strips: StripMark[];
  /** Semi-transparent overlay for Quick-Tune preview (tape placement hints). */
  ghostStrips: GhostStrip[];
  buttCapActive: boolean;
}

export function PaddleSvgView({
  geom,
  lengthMm,
  widthMm,
  physics,
  heatRx,
  heatRy,
  hesacoreVariant,
  strips,
  ghostStrips,
  buttCapActive,
}: PaddleSvgViewProps): React.ReactElement {
  const hesTextured = hesacoreVariant !== null;

  return (
    <Svg
      width="100%"
      height="100%"
      viewBox={`0 0 ${widthMm} ${lengthMm}`}
      preserveAspectRatio="xMidYMid meet"
    >
      <Defs>
        <ClipPath id="paddleFaceClipExport">
          <Rect x={0} y={0} width={widthMm} height={geom.faceHeightMm} />
        </ClipPath>
        <Pattern
          id="hesacoreGripExport"
          patternUnits="userSpaceOnUse"
          width={8}
          height={8}
        >
          <Rect width={8} height={8} fill="#2a2438" />
          <Line
            x1={0}
            y1={0}
            x2={8}
            y2={8}
            stroke="#4a3f5c"
            strokeWidth={0.8}
          />
          <Line
            x1={8}
            y1={0}
            x2={0}
            y2={8}
            stroke="#4a3f5c"
            strokeWidth={0.8}
          />
          <Circle cx={4} cy={4} r={1.2} fill="#6b5b7a" />
        </Pattern>
        <Pattern
          id="hesacoreCarbonExport"
          patternUnits="userSpaceOnUse"
          width={6}
          height={6}
        >
          <Rect width={6} height={6} fill="#171717" />
          <Line x1={0} y1={3} x2={6} y2={3} stroke="#404040" strokeWidth={0.6} />
          <Line x1={3} y1={0} x2={3} y2={6} stroke="#404040" strokeWidth={0.6} />
        </Pattern>
      </Defs>

      <Path d={paddlePathD(geom)} fill="#1e293b" />

      <G clipPath="url(#paddleFaceClipExport)">
        <Ellipse
          cx={geom.cxMm}
          cy={lengthMm - physics.balanceFromButtMm}
          rx={heatRx}
          ry={heatRy}
          fill="rgba(255, 120, 40, 0.28)"
        />
      </G>

      <Path
        d={(() => {
          const hl = geom.hl;
          const hr = geom.hr;
          const fh = geom.faceHeightMm;
          const lm = geom.lengthMm;
          const r = 10;
          return [
            `M ${hl} ${fh}`,
            `L ${hr} ${fh}`,
            `L ${hr} ${lm - r}`,
            `Q ${hr} ${lm} ${hr - r} ${lm}`,
            `L ${hl + r} ${lm}`,
            `Q ${hl} ${lm} ${hl} ${lm - r}`,
            "Z",
          ].join(" ");
        })()}
        fill={
          hesacoreVariant === "carbon"
            ? "url(#hesacoreCarbonExport)"
            : hesacoreVariant === "white"
              ? "url(#hesacoreGripExport)"
              : "#0f172a"
        }
        stroke={hesTextured ? "#64748b" : "#1e293b"}
        strokeWidth={1}
      />

      <Path
        d={paddlePathD(geom)}
        fill="none"
        stroke="#334155"
        strokeWidth={1.2}
      />

      {ghostStrips.map((g) => (
        <Rect
          key={g.key}
          x={g.xMm - NEOBADGE_VIS_W_MM / 2}
          y={g.yMm - NEOBADGE_VIS_H_MM / 2}
          width={NEOBADGE_VIS_W_MM}
          height={NEOBADGE_VIS_H_MM}
          rx={1.5}
          fill="rgba(34, 211, 238, 0.2)"
          stroke="rgba(34, 211, 238, 0.95)"
          strokeWidth={1.2}
          strokeDasharray="4 3"
        />
      ))}

      {strips.map((s) => (
        <Rect
          key={s.id}
          x={s.xMm - NEOBADGE_VIS_W_MM / 2}
          y={s.yMm - NEOBADGE_VIS_H_MM / 2}
          width={NEOBADGE_VIS_W_MM}
          height={NEOBADGE_VIS_H_MM}
          rx={1.5}
          fill={s.illegalSurface ? "#f87171" : "#94a3b8"}
          stroke={s.illegalSurface ? "#b91c1c" : "#64748b"}
          strokeWidth={0.6}
        />
      ))}

      {buttCapActive && (
        <Circle
          cx={geom.cxMm}
          cy={lengthMm - 6}
          r={7}
          fill="#d4af37"
          stroke="#b8860b"
          strokeWidth={1}
        />
      )}
    </Svg>
  );
}
