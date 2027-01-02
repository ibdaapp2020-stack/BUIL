import { inferRoomFlags } from "@/lib/calculations/calculations/room-metrics";
import { detectPlanTrade } from "@/lib/trades/work-trades";
import type { PlanKind } from "@/lib/plans/types";

const LABELS: Array<{ name: string; roomType: string; keys: string[] }> = [
  { name: "ח. שינה הורים", roomType: "bedroom", keys: ["הורים", "שינה הורים", "שינההורים"] },
  { name: 'ממ"ד', roomType: "mamad", keys: ["ממד", 'ממ"ד', "ממ״ד", "מרחב מוגן", "ממאד", "ממא"] },
  { name: "מקלחת", roomType: "bathroom", keys: ["מקלחת", "מקלח"] },
  { name: "ח. רחצה", roomType: "bathroom", keys: ["רחצה", "אמבט", "ח רחצה"] },
  { name: "שירותים", roomType: "bathroom", keys: ["שירותים", "שרותים", "בית שימוש"] },
  { name: "מטבח", roomType: "kitchen", keys: ["מטבח", "מטבחון"] },
  { name: "פ. משפחה", roomType: "living", keys: ["משפחה", "פינת משפחה", "פ משפחה"] },
  { name: "ח. ארונות", roomType: "storage", keys: ["ארונות", "ארון"] },
  { name: "ח. שירות", roomType: "service", keys: ["ח שירות", "חדר שירות", "כביסה"] },
  { name: "סלון", roomType: "living", keys: ["סלון"] },
  { name: "מרפסת", roomType: "balcony", keys: ["מרפסת", "מרפס"] },
  { name: "מעלית", roomType: "hall", keys: ["מעלית"] },
  { name: "מדרגות", roomType: "hall", keys: ["מדרגות", "מדרג"] },
  { name: "כניסה", roomType: "hall", keys: ["כניסה"] },
  { name: "ח. שינה", roomType: "bedroom", keys: ["שינה", "חשינה", "ח.שינה"] },
  { name: "מסדרון", roomType: "hall", keys: ["מסדרון", "מעבר", "פרוזדור"] },
];

function normalize(text: string): string {
  return text.replace(/[^\u0590-\u05FFa-zA-Z0-9"]/g, "").toLowerCase();
}

function reverseHebrew(text: string): string {
  return [...text].reverse().join("");
}

function hasKey(text: string, key: string): boolean {
  const needle = normalize(key);
  if (!needle) return false;
  return text.includes(needle) || text.includes(reverseHebrew(needle));
}

export function matchRoomLabel(raw: string, index: number): { name: string; roomType: string } {
  const text = normalize(raw);
  for (const label of LABELS) {
    if (label.keys.some((key) => hasKey(text, key))) {
      return { name: label.name, roomType: label.roomType };
    }
  }
  return { name: `חלל ${index + 1}`, roomType: "other" };
}

export function isKnownRoomLabel(raw: string): boolean {
  return !matchRoomLabel(raw, 0).name.startsWith("חלל");
}

export function flagsForRoom(name: string, roomType: string) {
  return inferRoomFlags(name, roomType);
}

export function detectPlanKind(text: string, fileName = ""): PlanKind {
  return detectPlanTrade(text, fileName);
}
