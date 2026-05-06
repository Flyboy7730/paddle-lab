import React from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  evaluateStandardSanctioningDimensions,
  mmToIn,
  REGULATION_MAX_LENGTH_IN,
  REGULATION_MAX_LENGTH_PLUS_WIDTH_IN,
} from "./paddleGeometry";

export interface TournamentLegalityProps {
  lengthMm: number;
  widthMm: number;
  /** True if any lead tape strip sits outside edge-guard + handle zones. */
  illegalSurfaceLead: boolean;
  /** UPA-A (PPA / MLP pro) equipment expectations. */
  upaAProMode: boolean;
}

const BODIES = [
  { id: "USAP", label: "USA Pickleball (USAP)" },
  { id: "PCO", label: "Pickleball Canada (PCO)" },
  { id: "APP", label: "APP" },
] as const;

export function TournamentLegality({
  lengthMm,
  widthMm,
  illegalSurfaceLead,
  upaAProMode,
}: TournamentLegalityProps): React.ReactElement {
  const dim = evaluateStandardSanctioningDimensions(lengthMm, widthMm);
  const usapLegal =
    dim.lengthOk && dim.sumOk && !illegalSurfaceLead;

  return (
    <View style={styles.card}>
      {usapLegal && (
        <View style={styles.usapBadge}>
          <Text style={styles.usapBadgeText}>USAP Legal</Text>
          <Text style={styles.usapBadgeSub}>
            Dimensions + surface (no illegal lead on face)
          </Text>
        </View>
      )}
      <Text style={styles.heading}>Tournament legality</Text>
      <Text style={styles.sub}>
        USAP, PCO, and APP (standard rules): length + width ≤{" "}
        {REGULATION_MAX_LENGTH_PLUS_WIDTH_IN}" and length ≤{" "}
        {REGULATION_MAX_LENGTH_IN}".
      </Text>

      <View style={styles.dimRow}>
        <Text style={styles.dimText}>
          L = {lengthMm.toFixed(1)} mm ({dim.lengthIn.toFixed(3)} in)
        </Text>
        <Text style={styles.dimText}>
          W = {widthMm.toFixed(1)} mm ({dim.widthIn.toFixed(3)} in)
        </Text>
        <Text style={styles.dimText}>
          L + W = {mmToIn(lengthMm + widthMm).toFixed(3)} in
        </Text>
      </View>

      {BODIES.map((b) => (
        <View key={b.id} style={styles.bodyRow}>
          <Text style={styles.bodyLabel}>{b.label}</Text>
          <CompliancePill
            ok={dim.lengthOk && dim.sumOk}
            text={
              dim.lengthOk && dim.sumOk
                ? "Dimensions OK"
                : "Dimension limit exceeded"
            }
          />
        </View>
      ))}

      {illegalSurfaceLead && (
        <View style={styles.alert}>
          <Text style={styles.alertText}>
            Illegal Surface Alteration (Rule 3.D.5).
          </Text>
          <Text style={styles.alertDetail}>
            Lead tape must be on the edge guard or handle only—not on the
            playing surface.
          </Text>
        </View>
      )}

      {upaAProMode && (
        <View style={styles.disclaimer}>
          <Text style={styles.disclaimerTitle}>UPA-A (Pro)</Text>
          <Text style={styles.disclaimerBody}>
            Warning: UPA-A (Pro) play requires PEF power testing{" "}
            {"<"} 0.385 and spin {"<"} 2,100 RPM.
          </Text>
        </View>
      )}
    </View>
  );
}

function CompliancePill({
  ok,
  text,
}: {
  ok: boolean;
  text: string;
}): React.ReactElement {
  return (
    <View style={[styles.pill, ok ? styles.pillOk : styles.pillBad]}>
      <Text style={styles.pillText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 16,
    padding: 12,
    borderRadius: 8,
    backgroundColor: "#0f172a",
    borderWidth: 1,
    borderColor: "#334155",
  },
  usapBadge: {
    marginBottom: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: "#14532d",
    borderWidth: 1,
    borderColor: "#22c55e",
  },
  usapBadgeText: {
    color: "#ecfdf5",
    fontWeight: "800",
    fontSize: 14,
    letterSpacing: 0.3,
  },
  usapBadgeSub: {
    color: "#bbf7d0",
    fontSize: 10,
    marginTop: 2,
  },
  heading: {
    color: "#f1f5f9",
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 6,
  },
  sub: {
    color: "#94a3b8",
    fontSize: 11,
    lineHeight: 16,
    marginBottom: 10,
  },
  dimRow: { gap: 4, marginBottom: 10 },
  dimText: { color: "#64748b", fontSize: 11 },
  bodyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  bodyLabel: { color: "#cbd5e1", fontSize: 12, flex: 1 },
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  pillOk: { backgroundColor: "#14532d" },
  pillBad: { backgroundColor: "#7f1d1d" },
  pillText: { color: "#f8fafc", fontSize: 11, fontWeight: "600" },
  alert: {
    marginTop: 10,
    padding: 10,
    borderRadius: 6,
    backgroundColor: "#451a03",
    borderWidth: 1,
    borderColor: "#c2410c",
  },
  alertText: {
    color: "#fed7aa",
    fontWeight: "700",
    fontSize: 13,
    marginBottom: 4,
  },
  alertDetail: { color: "#fdba74", fontSize: 11, lineHeight: 15 },
  disclaimer: {
    marginTop: 10,
    padding: 10,
    borderRadius: 6,
    backgroundColor: "#1e1b4b",
    borderWidth: 1,
    borderColor: "#6366f1",
  },
  disclaimerTitle: {
    color: "#c7d2fe",
    fontWeight: "700",
    fontSize: 12,
    marginBottom: 4,
  },
  disclaimerBody: { color: "#a5b4fc", fontSize: 11, lineHeight: 15 },
});
