import type { DestinationCategory, FeasibilityResult, FeasibilityStatus } from "../types";

export const categoryLabels: Record<DestinationCategory, string> = {
  supermarket: "スーパー",
  hospital: "病院",
  pharmacy: "薬局",
  city_hall: "市役所",
  station: "駅",
  social: "交流"
};

export const statusLabels: Record<FeasibilityStatus, string> = {
  ok: "行けそう",
  caution: "注意あり",
  support_needed: "支援が必要",
  unknown: "判定不能"
};

export function elderlyNextAction(results: FeasibilityResult[]): string {
  const preferred =
    results.find(
      (item) =>
        item.category === "supermarket" && (item.status === "ok" || item.status === "caution")
    ) ??
    results.find((item) => item.status === "ok" || item.status === "caution");

  if (!preferred) {
    return results.some(item => item.status === "support_needed")
      ? "家族や支援者と一緒に確認しましょう"
      : "行き先や日時を見直して、経路を確認しましょう";
  }

  return `まずは${categoryLabels[preferred.category]}へのリハーサルから始めましょう`;
}
