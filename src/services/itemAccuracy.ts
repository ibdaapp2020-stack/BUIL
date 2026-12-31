import type { BoqLang } from "@/lib/calculations/boqI18n";

export interface ItemAccuracyReason {
  code: string;
  severity: 'info' | 'warn' | 'critical';
  message: string;
}

export interface ItemAccuracy {
  score: number;
  level: 'high' | 'medium' | 'low';
  source: 'measured' | 'estimated' | 'formula' | 'reconciled';
  reasons: ItemAccuracyReason[];
}

export interface ItemAccuracyContext {
  lang: BoqLang;
  /** Vision element stats for this project */
  door?: {
    detected: number;
    deduped: number;
    expected: number;
    used: number;
    source: 'vision' | 'estimated' | 'reconciled';
    avgConfidence: number;
  };
  window?: {
    detected: number;
    avgConfidence: number;
  };
  column?: {
    detected: number;
    avgConfidence: number;
  };
  roomCount: number;
  avgElementConfidence: number;
  contingencyPercent: number;
}

function level(score: number): ItemAccuracy['level'] {
  if (score >= 85) return 'high';
  if (score >= 70) return 'medium';
  return 'low';
}

function msg(lang: BoqLang, he: string, en: string): string {
  return lang === 'he' ? he : en;
}

/**
 * Per-BOQ-line accuracy with concrete reasons (shown when user taps the %).
 */
export function buildItemAccuracy(itemKey: string | null, ctx: ItemAccuracyContext): ItemAccuracy {
  const key = (itemKey ?? '').toLowerCase();
  const c = ctx.contingencyPercent;

  if (key === 'doors' || key.includes('door')) {
    return doorAccuracy(ctx);
  }
  if (key === 'windows' || key.includes('window')) {
    return windowAccuracy(ctx);
  }
  if (key.includes('column') || key === 'concrete_columns' || key === 'steel_columns') {
    return columnAccuracy(ctx, key);
  }
  if (key.includes('beam') || key === 'concrete_beams' || key === 'steel_beams') {
    return {
      score: ctx.column && ctx.column.detected > 0 ? 82 : 74,
      level: level(ctx.column && ctx.column.detected > 0 ? 82 : 74),
      source: ctx.column && ctx.column.detected > 0 ? 'measured' : 'estimated',
      reasons: [
        {
          code: 'beam_from_plan',
          severity: 'info',
          message: msg(
            ctx.lang,
            'קורות מחושבות מזיהוי בתוכנית או מאורך משוער — בדקו מול פרטי קונסטרוקציה.',
            'Beams come from plan detection or estimated length — verify against structural drawings.'
          ),
        },
        contingencyReason(ctx.lang, c),
      ],
    };
  }
  if (key.includes('concrete') || key.includes('slab')) {
    return {
      score: 90,
      level: 'high',
      source: 'formula',
      reasons: [
        {
          code: 'area_times_thickness',
          severity: 'info',
          message: msg(
            ctx.lang,
            'בטון תקרה = שטח חדר × עובי (ברירת מחדל 12 ס״מ). דיוק גבוה אם שטחי החדרים נכונים.',
            'Slab concrete = room area × thickness (default 12cm). High accuracy if room areas are correct.'
          ),
        },
        contingencyReason(ctx.lang, c),
      ],
    };
  }
  if (key.includes('tile') || key.includes('floor')) {
    return {
      score: 91,
      level: 'high',
      source: 'formula',
      reasons: [
        {
          code: 'area_plus_waste',
          severity: 'info',
          message: msg(
            ctx.lang,
            'ריצוף = שטח חדר + פחת ~7%. תלוי בעיקר בדיוק שטחי החדרים מהתוכנית.',
            'Tiles = room area + ~7% waste. Depends mainly on room-area accuracy from the plan.'
          ),
        },
      ],
    };
  }
  if (key.includes('block')) {
    return {
      score: 84,
      level: 'medium',
      source: 'formula',
      reasons: [
        {
          code: 'wall_area_estimated',
          severity: 'warn',
          message: msg(
            ctx.lang,
            'בלוקים מחושבים משטח קירות משוער (היקף החדר × גובה). אם ההיקף לא מדויק — הכמות תזוז.',
            'Blocks are derived from estimated wall area (perimeter × height). Wrong perimeter → wrong quantity.'
          ),
        },
        {
          code: 'waste_included',
          severity: 'info',
          message: msg(ctx.lang, 'כולל פחת בלוקים ~7%.', 'Includes ~7% block waste.'),
        },
      ],
    };
  }
  if (key.includes('gypsum')) {
    return {
      score: 86,
      level: 'high',
      source: 'formula',
      reasons: [
        {
          code: 'gypsum_boards',
          severity: 'info',
          message: msg(
            ctx.lang,
            'הזמנת גבס כוללת לוחות 120×260 ס"מ, מסלולים וניצבים באורך 3 מ׳, כולל 10% פחת.',
            'Gypsum order includes 120×260 cm boards plus 3 m tracks and studs, including 10% waste.'
          ),
        },
      ],
    };
  }
  if (key.includes('paint') || key.includes('plaster') || key.includes('spackle')) {
    return {
      score: 83,
      level: 'medium',
      source: 'formula',
      reasons: [
        {
          code: 'from_wall_area',
          severity: 'warn',
          message: msg(
            ctx.lang,
            'נגזר משטח קירות משוער — פחות מדויק משטחי רצפה.',
            'Derived from estimated wall area — less precise than floor areas.'
          ),
        },
      ],
    };
  }
  if (key === 'concrete_mamad') {
    return {
      score: 86,
      level: 'high',
      source: 'formula',
      reasons: [
        {
          code: 'mamad_concrete_walls',
          severity: 'info',
          message: msg(
            ctx.lang,
            'קירות הממ״ד מחושבים כבטון מזוין, בלי בלוקים.',
            'Mamad walls are counted as reinforced concrete, without blocks.'
          ),
        },
        contingencyReason(ctx.lang, c),
      ],
    };
  }
  if (key.includes('mamad')) {
    return {
      score: 86,
      level: 'high',
      source: 'formula',
      reasons: [
        {
          code: 'mamad_steel_ratio',
          severity: 'info',
          message: msg(
            ctx.lang,
            'פלדת ממ״ד לפי יחס SI על שטח קירות הממ״ד שזוהה.',
            'Mamad steel from SI ratio on detected mamad wall area.'
          ),
        },
        contingencyReason(ctx.lang, c),
      ],
    };
  }

  // Default
  const score = Math.round(Math.min(92, Math.max(72, ctx.avgElementConfidence || 80)));
  return {
    score,
    level: level(score),
    source: 'formula',
    reasons: [
      {
        code: 'general',
        severity: 'info',
        message: msg(
          ctx.lang,
          'כמות לפי נוסחת SI. בדקו מול התוכנית אם יש חריגה.',
          'Quantity from SI formula. Cross-check against the plan if anything looks off.'
        ),
      },
      contingencyReason(ctx.lang, c),
    ],
  };
}

function contingencyReason(lang: BoqLang, percent: number): ItemAccuracyReason {
  return {
    code: 'contingency',
    severity: 'info',
    message: msg(
      lang,
      `כולל כ־${percent}% רזרבה / פחת כדי לא להחסיר בשטח.`,
      `Includes ~${percent}% contingency/waste so site quantities are less likely to run short.`
    ),
  };
}

function doorAccuracy(ctx: ItemAccuracyContext): ItemAccuracy {
  const d = ctx.door;
  const reasons: ItemAccuracyReason[] = [];
  let score = 78;
  let source: ItemAccuracy['source'] = 'estimated';

  if (!d || d.detected === 0) {
    score = 62;
    source = 'estimated';
    reasons.push({
      code: 'doors_estimated',
      severity: 'critical',
      message: msg(
        ctx.lang,
        'ה-AI לא זיהה דלתות בתוכנית — הכמות היא הערכה (בערך דלת אחת לכל חדר מגורים). בדקו ידנית.',
        'AI did not detect doors on the plan — quantity is estimated (~1 door per livable room). Verify manually.'
      ),
    });
  } else if (d.source === 'reconciled') {
    score = 68;
    source = 'reconciled';
    reasons.push({
      code: 'doors_reconciled',
      severity: 'warn',
      message: msg(
        ctx.lang,
        `זוהו ${d.detected} דלתות (אחרי סינון כפילויות: ${d.deduped}), אבל לפי מספר החדרים צפויות ~${d.expected}. השתמשנו ב־${d.used} אחרי התאמה — כדאי לספור בתוכנית.`,
        `Detected ${d.detected} doors (after dedupe: ${d.deduped}), but ~${d.expected} expected from room count. Using ${d.used} after reconciliation — count them on the plan.`
      ),
    });
  } else {
    score = Math.round(Math.min(88, Math.max(70, d.avgConfidence * 0.85 + 10)));
    source = 'measured';
    reasons.push({
      code: 'doors_from_vision',
      severity: 'info',
      message: msg(
        ctx.lang,
        `נספרו ${d.used} דלתות מהתוכנית (דיוק זיהוי ממוצע ${Math.round(d.avgConfidence)}%).`,
        `Counted ${d.used} doors from the plan (avg detection confidence ${Math.round(d.avgConfidence)}%).`
      ),
    });
    if (d.deduped < d.detected) {
      score -= 4;
      reasons.push({
        code: 'doors_deduped',
        severity: 'warn',
        message: msg(
          ctx.lang,
          `הוסרו ${d.detected - d.deduped} זיהויים כפולים (אותה דלת זוהתה יותר מפעם).`,
          `Removed ${d.detected - d.deduped} duplicate detections (same door seen more than once).`
        ),
      });
    }
    if (d.expected > 0 && Math.abs(d.used - d.expected) >= 2) {
      score -= 6;
      reasons.push({
        code: 'doors_vs_rooms',
        severity: 'warn',
        message: msg(
          ctx.lang,
          `לפי ${ctx.roomCount} חדרים היינו מצפים לכ־${d.expected} דלתות; בפועל ${d.used}.`,
          `From ${ctx.roomCount} rooms we'd expect ~${d.expected} doors; got ${d.used}.`
        ),
      });
    }
  }

  reasons.push({
    code: 'no_door_contingency',
    severity: 'info',
    message: msg(
      ctx.lang,
      'אין תוספת רזרבה על מספר הדלתות (יחידות שלמות) — רק מה שנספר/הוערך.',
      'No contingency bump on door count (whole units) — only what was counted/estimated.'
    ),
  });

  score = Math.max(40, Math.min(95, score));
  return { score, level: level(score), source, reasons };
}

function windowAccuracy(ctx: ItemAccuracyContext): ItemAccuracy {
  const w = ctx.window;
  const reasons: ItemAccuracyReason[] = [];
  if (!w || w.detected === 0) {
    return {
      score: 58,
      level: 'low',
      source: 'estimated',
      reasons: [
        {
          code: 'windows_missing',
          severity: 'critical',
          message: msg(
            ctx.lang,
            'לא זוהו חלונות — ייתכן שהכמות חסרה. סמנו חלונות בתוכנית או עדכנו ידנית.',
            'No windows detected — quantity may be incomplete. Mark windows on the plan or edit manually.'
          ),
        },
      ],
    };
  }
  const score = Math.round(Math.min(88, Math.max(68, w.avgConfidence * 0.85 + 8)));
  reasons.push({
    code: 'windows_from_vision',
    severity: 'info',
    message: msg(
      ctx.lang,
      `נספרו ${w.detected} חלונות מהתוכנית (דיוק ממוצע ${Math.round(w.avgConfidence)}%).`,
      `Counted ${w.detected} windows from the plan (avg confidence ${Math.round(w.avgConfidence)}%).`
    ),
  });
  return { score, level: level(score), source: 'measured', reasons };
}

function columnAccuracy(ctx: ItemAccuracyContext, key: string): ItemAccuracy {
  const col = ctx.column;
  if (!col || col.detected === 0) {
    return {
      score: 65,
      level: 'low',
      source: 'estimated',
      reasons: [
        {
          code: 'columns_missing',
          severity: 'warn',
          message: msg(
            ctx.lang,
            'לא זוהו עמודים — אם יש עמודי בטון בתוכנית, הכמות חסרה.',
            'No columns detected — if the plan has concrete columns, this quantity is missing.'
          ),
        },
      ],
    };
  }
  const score = Math.round(Math.min(90, Math.max(72, col.avgConfidence * 0.9 + 5)));
  return {
    score,
    level: level(score),
    source: 'measured',
    reasons: [
      {
        code: 'columns_from_vision',
        severity: 'info',
        message: msg(
          ctx.lang,
          `זוהו ${col.detected} עמודים. ${key.includes('steel') ? 'פלדה' : 'נפח בטון'} לפי מידות העמוד.`,
          `Detected ${col.detected} columns. ${key.includes('steel') ? 'Steel' : 'Concrete volume'} from column dimensions.`
        ),
      },
      contingencyReason(ctx.lang, ctx.contingencyPercent),
    ],
  };
}
