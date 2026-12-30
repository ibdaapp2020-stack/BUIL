import type { BoqCategory } from "@/types/domain";

export { formatQty } from "@/utils/format";

export function boqEmoji(description: string): string {
  const d = description.toLowerCase();
  if (d.includes("בטון") || d.includes("concrete")) return "🏗️";
  if (d.includes("בלוק") || d.includes("block")) return "🧱";
  if (d.includes("ברזל") || d.includes("פלד") || d.includes("steel") || d.includes("iron")) {
    return "⚙️";
  }
  if (d.includes("ריצוף") || d.includes("tile") || d.includes("אריח") || d.includes("חיפוי")) {
    return "🔳";
  }
  if (d.includes("צבע") || d.includes("paint")) return "🎨";
  if (d.includes("טיח") || d.includes("plaster") || d.includes("גבס") || d.includes("gypsum")) return "🪣";
  if (d.includes("איטום") || d.includes("waterproof")) return "🛡️";
  if (d.includes("קורה") || d.includes("beam")) return "📐";
  if (d.includes("דלת") || d.includes("door")) return "🚪";
  return "📋";
}

export function boqCategory(description: string): Exclude<BoqCategory, "all"> | "other" {
  const d = description.toLowerCase();
  if (d.includes("בטון") || d.includes("concrete")) return "concrete";
  if (d.includes("בלוק") || d.includes("block")) return "blocks";
  if (d.includes("ברזל") || d.includes("פלד") || d.includes("steel")) return "steel";
  if (d.includes("ריצוף") || d.includes("tile") || d.includes("אריח") || d.includes("חיפוי")) {
    return "tiles";
  }
  return "other";
}

export function accuracyLevel(score: number): "high" | "medium" | "low" {
  if (score >= 85) return "high";
  if (score >= 70) return "medium";
  return "low";
}

export function boqLineDescription(item: {
  description?: string | null;
  descriptionHe?: string | null;
}): string {
  if (item.description && item.description.length > 0) return item.description;
  return item.descriptionHe ?? "";
}

/** Confidence estimate used when a line has no server accuracy payload. */
export function boqAccuracyScore(description: string): number {
  const d = description.toLowerCase();
  if (
    d.includes("בטון") ||
    d.includes("concrete") ||
    d.includes("ריצוף") ||
    d.includes("floor tile") ||
    d.includes("אריח")
  ) {
    return 92;
  }
  if (d.includes("דלת") || d.includes("door")) return 78;
  if (
    d.includes("בלוק") ||
    d.includes("block") ||
    d.includes("צבע") ||
    d.includes("paint") ||
    d.includes("טיח") ||
    d.includes("plaster") ||
    d.includes("גבס") ||
    d.includes("gypsum")
  ) {
    return 84;
  }
  if (
    d.includes("פלד") ||
    d.includes("ברזל") ||
    d.includes("steel") ||
    d.includes('ממ"ד') ||
    d.includes("mamad")
  ) {
    return 86;
  }
  return 88;
}

export function roomColor(name?: string | null, type?: string | null): string {
  const n = (name ?? type ?? "").toLowerCase();
  if (n.includes('ממ"ד') || n.includes("mamad")) return "#B91C1C";
  if (n.includes("שינה") || n.includes("הורים") || n.includes("bed")) return "#A78BFA";
  if (n.includes("מק") || n.includes("רחצה") || n.includes("bath")) return "#22D3EE";
  if (n.includes("מרפסת") || n.includes("balcon")) return "#2ECC71";
  if (n.includes("שירות") || n.includes("service")) return "#F97316";
  if (n.includes("מעבר") || n.includes("hall")) return "#0D9488";
  if (type === "room") return "#A78BFA";
  return "#007AFF";
}
