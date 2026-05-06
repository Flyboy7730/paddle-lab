import library from "../data/library.json";

export interface ProTourGhostTape {
  hours: number[];
}

export interface ProTourBenchmark {
  id: string;
  label: string;
  groupId: string | null;
  groupLabel: string | null;
  powerRating: number;
  handSpeedRating: number;
  stabilityRating: number;
  ghostTape: ProTourGhostTape;
}

export const PRO_TOUR_BENCHMARKS: ProTourBenchmark[] =
  library.proBenchmarks as ProTourBenchmark[];

export function findProTourBenchmark(
  id: string | null,
): ProTourBenchmark | null {
  if (id == null) return null;
  return PRO_TOUR_BENCHMARKS.find((p) => p.id === id) ?? null;
}

/** Grouped entries (e.g. The Annas) vs solo pros for chip layout. */
export function partitionProTourBenchmarks(): {
  groups: Map<string, ProTourBenchmark[]>;
  solo: ProTourBenchmark[];
} {
  const groups = new Map<string, ProTourBenchmark[]>();
  const solo: ProTourBenchmark[] = [];
  for (const p of PRO_TOUR_BENCHMARKS) {
    if (p.groupId != null && p.groupId !== "") {
      const list = groups.get(p.groupId) ?? [];
      list.push(p);
      groups.set(p.groupId, list);
    } else {
      solo.push(p);
    }
  }
  for (const [, list] of groups) {
    list.sort((a, b) => a.label.localeCompare(b.label));
  }
  solo.sort((a, b) => a.label.localeCompare(b.label));
  return { groups, solo };
}
