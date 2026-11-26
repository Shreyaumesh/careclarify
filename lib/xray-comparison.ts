import type { XrayAnalysisResult } from "@/lib/xray-schema";

export interface XrayObservationComparison {
  key: string;
  label: string;
  region: string;
  earlier: { observation: string; status: string } | null;
  later: { observation: string; status: string } | null;
  state: "matched" | "wording_changed" | "earlier_only" | "later_only";
}

/** Only identical saved study types are comparable. Different projections can
 * change what is visible, so this deliberately does not infer compatibility. */
export function areCompatibleXrayExaminations(earlier: string, later: string) {
  return Boolean(earlier && later && earlier.trim() === later.trim());
}

export function compareXrayObservations(
  earlier: XrayAnalysisResult,
  later: XrayAnalysisResult
): XrayObservationComparison[] {
  const earlierByKey = new Map(
    earlier.anatomicalObservations.map((item) => [
      `${item.region}:${item.label.trim().toLowerCase()}`,
      item,
    ])
  );
  const laterByKey = new Map(
    later.anatomicalObservations.map((item) => [
      `${item.region}:${item.label.trim().toLowerCase()}`,
      item,
    ])
  );

  return [...new Set([...earlierByKey.keys(), ...laterByKey.keys()])].map((key) => {
    const before = earlierByKey.get(key) || null;
    const after = laterByKey.get(key) || null;
    const normalizedBefore = before?.observation.trim().toLowerCase();
    const normalizedAfter = after?.observation.trim().toLowerCase();
    return {
      key,
      label: before?.label || after?.label || "Recorded area",
      region: before?.region || after?.region || "other",
      earlier: before ? { observation: before.observation, status: before.status } : null,
      later: after ? { observation: after.observation, status: after.status } : null,
      state: !before
        ? "later_only"
        : !after
          ? "earlier_only"
          : normalizedBefore === normalizedAfter && before.status === after.status
            ? "matched"
            : "wording_changed",
    };
  });
}
