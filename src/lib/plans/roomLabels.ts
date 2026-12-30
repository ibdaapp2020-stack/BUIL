import { inferRoomFlags } from "@/lib/calculations/calculations/room-metrics";
import { detectPlanTrade } from "@/lib/trades/work-trades";
import type { PlanKind } from "@/lib/plans/types";

const LABELS: Array<{ name: string; roomType: string; keys: string[] }> = [
  { name: "ח. שינה הורים", roomType: "bedroom", keys: ["הורים", "שינה הורים"] },
  { name: 'ממ"ד', roomType: "mamad", keys: ["ממד", 'ממ"ד', "מרחב מוגן"] },
  { name: "מקלחת", roomType: "bathroom", keys: ["מקלחת", "מקלח"] },
  { name: "ח. רחצה", roomType: "bathroom", keys: ["רחצה", "אמבט"] },
  { name: "שירותים", roomType: "bathroom", keys: ["שירותים", "בית שימוש"] },
  { name: "מטבח", roomType: "kitchen", keys: ["מטבח"] },
  { name: "פ. משפחה", roomType: "living", keys: ["משפחה", "פינת"] },
  { name: "ח. ארונות", roomType: "storage", keys: ["ארונות", "ארון"] },
  { name: "ח. שירות", roomType: "service", keys: ["שירות"] },
  { name: "סלון", roomType: "living", keys: ["סלון"] },
  { name: "מרפסת", roomType: "balcony", keys: ["מרפסת"] },
  { name: "מעלית", roomType: "hall", keys: ["מעלית"] },
  { name: "מדרגות", roomType: "hall", keys: ["מדרגות", "כניסה"] },
  { name: "ח. שינה", roomType: "bedroom", keys: ["שינה", "חשינה"] },
  { name: "מסדרון", roomType: "hall", keys: ["מסדרון", "מעבר", "פרוזדור"] },
];

function normalize(text: string): string {
  return text.replace(/[^\u0590-\u05FFa-zA-Z0-9"]/g, "").toLowerCase();
}

export function matchRoomLabel(raw: string, index: number): { name: string; roomType: string } {
  const text = normalize(raw);
  for (const label of LABELS) {
    if (label.keys.some((key) => text.includes(normalize(key)))) {
      return { name: label.name, roomType: label.roomType };
    }
  }
  return { name: `חלל ${index + 1}`, roomType: "other" };
}

export function flagsForRoom(name: string, roomType: string) {
  return inferRoomFlags(name, roomType);
}

export function detectPlanKind(text: string, fileName = ""): PlanKind {
  return detectPlanTrade(text, fileName);
}
