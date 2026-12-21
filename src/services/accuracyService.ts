import { desc, eq, inArray } from 'drizzle-orm';
import { db } from "@/lib/db";
import { plans, rooms, elements } from "@/lib/db/schema";
import { reconcileDoorCount } from "@/lib/calculations/doorCounting";
import { inferRoomFlags } from "@/lib/calculations/roomMetrics";
import type { BoqLang } from "@/lib/calculations/boqI18n";
import type { ItemAccuracyContext } from './itemAccuracy';

export type AccuracyLevel = 'high' | 'medium' | 'low';

export interface AccuracyReason {
  code: string;
  severity: 'info' | 'warn' | 'critical';
  messageEn: string;
  messageHe: string;
}

export interface ProjectAccuracy {
  /** 0–100 overall confidence for BOQ reliability */
  score: number;
  level: AccuracyLevel;
  /** Average vision confidence across detected elements */
  avgElementConfidence: number;
  roomCount: number;
  doorCount: number;
  windowCount: number;
  columnCount: number;
  lowConfidenceCount: number;
  contingencyPercent: number;
  reasons: AccuracyReason[];
}

function levelFromScore(score: number): AccuracyLevel {
  if (score >= 85) return 'high';
  if (score >= 70) return 'medium';
  return 'low';
}

/**
 * Build an explainable accuracy report from ALL plans' vision results
 * (residential buildings often upload one file per floor).
 * Low scores always include human-readable reasons (EN + HE).
 */
export async function assessProjectAccuracy(projectId: string): Promise<ProjectAccuracy> {
  const planRows = await db
    .select()
    .from(plans)
    .where(eq(plans.projectId, projectId))
    .orderBy(desc(plans.createdAt));
  const planIds = planRows.map((p) => p.id);

  if (planIds.length === 0) {
    return {
      score: 0,
      level: 'low',
      avgElementConfidence: 0,
      roomCount: 0,
      doorCount: 0,
      windowCount: 0,
      columnCount: 0,
      lowConfidenceCount: 0,
      contingencyPercent: 6,
      reasons: [
        {
          code: 'no_plan',
          severity: 'critical',
          messageEn: 'No analyzed plan yet — upload a plan and wait for AI analysis to finish.',
          messageHe: 'עדיין אין תוכנית מנותחת — העלו תוכנית והמתינו לסיום ניתוח ה-AI.',
        },
      ],
    };
  }

  const roomRows = await db.select().from(rooms).where(inArray(rooms.planId, planIds));
  const elementRows = await db.select().from(elements).where(inArray(elements.planId, planIds));

  const roomEls = elementRows.filter((e) => e.type === 'room');
  const doors = elementRows.filter((e) => e.type === 'door');
  const windows = elementRows.filter((e) => e.type === 'window');
  const columns = elementRows.filter((e) => e.type === 'column');
  const scored = elementRows.filter((e) => (e.confidenceScore ?? 0) > 0);
  const lowConfidence = scored.filter((e) => (e.confidenceScore ?? 0) < 70);

  const avg =
    scored.length > 0
      ? scored.reduce((s, e) => s + (e.confidenceScore ?? 0), 0) / scored.length
      : 0;

  const roomCount = Math.max(roomRows.length, roomEls.length);
  const reasons: AccuracyReason[] = [];

  // Start from average vision confidence, then penalize coverage gaps
  let score = avg > 0 ? avg : 55;

  if (roomCount === 0) {
    score -= 35;
    reasons.push({
      code: 'no_rooms',
      severity: 'critical',
      messageEn: 'No rooms were detected — the plan may be too blurry, rotated, or unlabeled.',
      messageHe: 'לא זוהו חדרים — ייתכן שהתוכנית מטושטשת, מסובבת או בלי תוויות.',
    });
  } else if (roomCount < 3 && planIds.length === 1) {
    score -= 12;
    reasons.push({
      code: 'few_rooms',
      severity: 'warn',
      messageEn: `Only ${roomCount} room(s) detected — typical apartments have 6–15 spaces. Check for missing halls/bathrooms.`,
      messageHe: `זוהו רק ${roomCount} חדרים — בדירה טיפוסית יש 6–15 חללים. בדקו מעברים/מקלחות חסרים.`,
    });
  }

  if (planIds.length > 1) {
    reasons.push({
      code: 'multi_plan_building',
      severity: 'info',
      messageEn: `BOQ aggregates ${planIds.length} plan files (${roomCount} rooms total) — suitable for multi-floor residential buildings.`,
      messageHe: `כתב הכמויות מאגד ${planIds.length} קבצי תוכנית (${roomCount} חדרים בסך הכל) — מתאים לבניין מגורים רב-קומתי.`,
    });
  }

  if (doors.length === 0 && roomCount > 0) {
    score -= 10;
    reasons.push({
      code: 'no_doors',
      severity: 'warn',
      messageEn: 'No doors detected — door quantities may be estimated (1 per room), not measured from the plan.',
      messageHe: 'לא זוהו דלתות — הכמויות עשויות להיות משוערות (דלת לחדר), לא נמדדו מהתוכנית.',
    });
  }

  if (windows.length === 0 && roomCount > 2) {
    score -= 8;
    reasons.push({
      code: 'no_windows',
      severity: 'warn',
      messageEn: 'No windows detected — window quantities may be incomplete.',
      messageHe: 'לא זוהו חלונות — כמויות החלונות עלולות להיות חלקיות.',
    });
  }

  if (columns.length === 0 && roomCount > 3) {
    score -= 6;
    reasons.push({
      code: 'no_columns',
      severity: 'info',
      messageEn: 'No columns detected — concrete column quantities may be missing if the plan has structural columns.',
      messageHe: 'לא זוהו עמודים — כמויות בטון לעמודים עלולות להיות חסרות אם יש עמודים בתוכנית.',
    });
  }

  if (lowConfidence.length >= 3) {
    score -= 10;
    reasons.push({
      code: 'low_confidence_elements',
      severity: 'warn',
      messageEn: `${lowConfidence.length} elements have low confidence (<70%) — review them before ordering materials.`,
      messageHe: `${lowConfidence.length} אלמנטים בדיוק נמוך (<70%) — מומלץ לבדוק לפני הזמנת חומרים.`,
    });
  }

  if (avg > 0 && avg < 75) {
    reasons.push({
      code: 'blurry_or_dense',
      severity: 'warn',
      messageEn: `Average detection confidence is ${Math.round(avg)}% — try a clearer, higher-resolution scan (PDF preferred).`,
      messageHe: `דיוק הזיהוי הממוצע הוא ${Math.round(avg)}% — נסו סריקה ברורה יותר ברזולוציה גבוהה (מומלץ PDF).`,
    });
  }

  // Always explain contingency when we have a BOQ
  reasons.push({
    code: 'contingency_applied',
    severity: 'info',
    messageEn: 'Quantities include ~6% contingency (plus material waste factors) so the BOQ is less likely to run short on site.',
    messageHe: 'הכמויות כוללות כ־6% רזרבה (בנוסף לאחוזי פחת) כדי שהכתב כמויות לא יחסר בשטח.',
  });

  if (reasons.every((r) => r.severity === 'info') && score >= 85) {
    reasons.unshift({
      code: 'looks_good',
      severity: 'info',
      messageEn: 'Detection looks solid — still verify critical counts (doors, windows, ממ״ד) before purchasing.',
      messageHe: 'הזיהוי נראה טוב — עדיין מומלץ לאמת כמויות קריטיות (דלתות, חלונות, ממ״ד) לפני רכישה.',
    });
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  return {
    score,
    level: levelFromScore(score),
    avgElementConfidence: Math.round(avg),
    roomCount,
    doorCount: doors.length,
    windowCount: windows.length,
    columnCount: columns.length,
    lowConfidenceCount: lowConfidence.length,
    contingencyPercent: 6,
    reasons,
  };
}

export function localizeAccuracyReasons(
  report: ProjectAccuracy,
  lang: 'he' | 'en'
): Array<{ code: string; severity: string; message: string }> {
  return report.reasons.map((r) => ({
    code: r.code,
    severity: r.severity,
    message: lang === 'he' ? r.messageHe : r.messageEn,
  }));
}

function avgConfidence(rows: Array<{ confidenceScore: number | null }>): number {
  const scored = rows.filter((e) => (e.confidenceScore ?? 0) > 0);
  if (scored.length === 0) return 0;
  return scored.reduce((s, e) => s + (e.confidenceScore ?? 0), 0) / scored.length;
}

/** Context for per-BOQ-line accuracy (tap a line → why this %). */
export async function buildItemAccuracyContext(
  projectId: string,
  lang: BoqLang
): Promise<ItemAccuracyContext> {
  const overall = await assessProjectAccuracy(projectId);

  const planRows = await db
    .select()
    .from(plans)
    .where(eq(plans.projectId, projectId));
  const planIds = planRows.map((p) => p.id);

  if (planIds.length === 0) {
    return {
      lang,
      roomCount: 0,
      avgElementConfidence: 0,
      contingencyPercent: overall.contingencyPercent,
    };
  }

  const roomRows = await db.select().from(rooms).where(inArray(rooms.planId, planIds));
  const elementRows = await db.select().from(elements).where(inArray(elements.planId, planIds));

  const doors = elementRows.filter((e) => e.type === 'door');
  const windows = elementRows.filter((e) => e.type === 'window');
  const columns = elementRows.filter((e) => e.type === 'column');

  const roomFlags = roomRows.map((r) => {
    const flags = inferRoomFlags(r.name);
    return {
      name: r.name,
      isHall: flags.isHall,
      isExternal: flags.isExternal,
      isStorage: flags.isStorage,
    };
  });
  const decision = reconcileDoorCount(
    doors.map((d) => ({
      type: d.type,
      confidenceScore: d.confidenceScore ?? undefined,
      geometry: d.geometry,
      dimensions: d.dimensions,
      roomId: d.roomId,
    })),
    roomFlags
  );

  return {
    lang,
    roomCount: overall.roomCount,
    avgElementConfidence: overall.avgElementConfidence,
    contingencyPercent: overall.contingencyPercent,
    door: {
      detected: decision.rawVisionCount,
      deduped: decision.dedupedVisionCount,
      expected: decision.expectedCount,
      used: decision.count,
      source: decision.source,
      avgConfidence: avgConfidence(doors),
    },
    window: {
      detected: windows.length,
      avgConfidence: avgConfidence(windows),
    },
    column: {
      detected: columns.length,
      avgConfidence: avgConfidence(columns),
    },
  };
}
