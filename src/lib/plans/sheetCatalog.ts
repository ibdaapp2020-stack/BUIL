import type { PlanKind } from "@/lib/plans/types";
import { detectFloorNumber, isConstructionPlan } from "@/lib/plans/floorDetect";

export type SheetRole =
  | "floor"
  | "elevation"
  | "section"
  | "detail"
  | "schedule"
  | "overlay"
  | "structure"
  | "rendering"
  | "unknown";

export interface SheetCatalogEntry {
  role: SheetRole;
  trade: PlanKind;
  floor: number | null;
  construction: boolean;
  geometry: boolean;
}

function haystack(fileName: string, text = ""): string {
  return `${fileName} ${text}`.replace(/[_./\\-]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
}

function floorFromName(fileName: string, text: string): number | null {
  const fromFile = floorFromHay(haystack(fileName));
  if (fromFile != null || !text.trim()) return fromFile;
  return floorFromHay(haystack(fileName, text));
}

function floorFromHay(hay: string): number | null {
  const zabo = hay.match(/\ba\s*0*(09[7-9]|10\d|110)\b/);
  if (zabo?.[1]) {
    const sheet = Number(zabo[1]);
    if (sheet >= 97 && sheet <= 99) return sheet - 100;
    if (sheet === 100) return 0;
    if (sheet >= 101 && sheet <= 108) return sheet - 100;
    if (sheet === 109 || sheet === 110) return 90;
  }
  const highland = hay.match(/\bfl\s*0*(\d{1,3})\b/) ?? hay.match(/\bm48fl0*(\d{1,3})\b/);
  if (/fl\s*gag|flgag|קומת גג|תכנית גג|תוכנית גג|\bkgag\b/.test(hay)) return 90;
  if (/fl\s*teh|flteh/.test(hay)) return 80;
  const highlandBasementFloor = hay.match(/\bm48fl0*0*.*\bb([1-3])\b/);
  if (highlandBasementFloor?.[1]) return -Number(highlandBasementFloor[1]);
  if (highland?.[1]) return Number(highland[1]);
  if (/\bfl\s*3\s*7\b|\bfl3 7\b/.test(hay)) return 3;
  const mintz = hay.match(/\bk\s*(\d+)(?:\s*\d+)?\s*50\b/) ?? hay.match(/\bk(\d+)(?:\s+\d+)?\b/);
  if (/\bkm\s*1\b|km1/.test(hay)) return -1;
  if (/\bkm\s*2\b|km2/.test(hay)) return -2;
  if (/\bkm\s*3\b|km3/.test(hay)) return -3;
  if (/\bkk\b|\bk kk\b|קומת קרקע|קרקע/.test(hay) && !/\bk\s*[1-9]/.test(hay) && !/km\d/.test(hay)) return 0;
  if (mintz?.[1] && /komot|\bk\d/.test(hay)) return Number(mintz[1]);
  if (/\bbas\b|מרתף/.test(hay)) {
    const numbered = hay.match(/מרתף\s*-?\s*(\d+)/) ?? hay.match(/bas\s*-*\s*0*(\d+)/);
    if (numbered?.[1]) return -Math.max(1, Number(numbered[1]) > 10 ? 1 : Number(numbered[1]));
    return -1;
  }
  const highlandBasement = hay.match(/\bm48(?:fl|bn).*\bb([1-3])\b/);
  if (highlandBasement?.[1] && !highland?.[1]) return -Number(highlandBasement[1]);
  if (/\bent\b|כניסה/.test(hay) && /sye|שלד|קונסטרוק|bar /.test(hay)) return 0;
  const detected = detectFloorNumber(hay, "", Number.NaN);
  return Number.isFinite(detected) ? detected : null;
}

export function catalogSheet(fileName: string, text = ""): SheetCatalogEntry {
  const named = catalogFromHay(haystack(fileName), floorFromName(fileName, text), isConstructionPlan("", fileName) || /\bsye\b|\bשלד\b/.test(haystack(fileName)));
  if (named.role !== "unknown" || !text.trim()) return named;
  const fromText = catalogFromHay(
    haystack(fileName, text),
    floorFromName(fileName, text),
    isConstructionPlan(text, fileName) || /\bsye\b|\bשלד\b/.test(haystack(fileName, text)),
  );
  if (fromText.construction && /שינה|סלון|מטבח|הריסה|מחסן|ממ["״']?ד/.test(text)) {
    return { role: "floor", trade: "architectural", floor: fromText.floor ?? 1, construction: false, geometry: true };
  }
  return fromText;
}

function catalogFromHay(hay: string, floor: number | null, construction: boolean): SheetCatalogEntry {

  if (/\b(jpg|jpeg|png)\b/.test(hay) && /highland|tiberias|הדמי/.test(hay)) {
    return { role: "rendering", trade: "unknown", floor, construction: false, geometry: false };
  }
  if (/רשימ|רשימות|מפרט|schedule|finish mats|gmr|שמות פרטים|רשימת גיליונות|רשימת תכניות|רשימת תוכניות|\bm48st\b|\b632 r nag\b|\b632w r msg\b|\br nag\b|\br msg\b/.test(hay)) {
    return { role: "schedule", trade: tradeFromHay(hay, construction), floor, construction, geometry: false };
  }
  if (/אלומינ|aluminium|aluminum/.test(hay)) {
    return { role: "schedule", trade: "aluminum", floor, construction: false, geometry: false };
  }
  if (/\bdoor\b|דלתות|רשימת דלת/.test(hay)) {
    return { role: "schedule", trade: "doors", floor, construction: false, geometry: false };
  }
  if (/finish|צבע|גמר/.test(hay)) {
    return { role: "schedule", trade: "paint", floor, construction: false, geometry: false };
  }
  if (/\bmetal\b|מסגרות/.test(hay)) {
    return { role: "schedule", trade: "steel", floor, construction: false, geometry: false };
  }
  if (
    /חזית|elevation|\bel\d|\bse\d/.test(hay) === false &&
    /(?:^|\s)h\s|דרומית|צפונית|מזרחית|מערבית/.test(hay) &&
    /komot|632/.test(hay)
  ) {
    return { role: "elevation", trade: "architectural", floor, construction: false, geometry: false };
  }
  if (/חזית|elevation|\bm48el|\ba20\d\b|\ba200\b/.test(hay)) {
    return { role: "elevation", trade: "architectural", floor, construction: false, geometry: false };
  }
  if (/חתך|חתכים|section|\bm48se|\ba30\d\b|\ba441\b|\bsec\b|madregot sec/.test(hay)) {
    return { role: "section", trade: construction ? "concrete" : "architectural", floor, construction, geometry: false };
  }
  if (/פרט|פרטים|detail|\bdt\b|\bm48dt\b|\ba42\d\b|\ba440\b|prat|madregot|מדרגות/.test(hay) && !/קומה|floor|\bfl\b|\bk\d|komot/.test(hay)) {
    return { role: "detail", trade: construction ? "concrete" : "architectural", floor, construction, geometry: false };
  }
  if (
    /אינסטל|ספרינקל|חשמל|plumbing|electric|-model\b|\bmodel\b/.test(hay) ||
    /^(?:k\d+(?:\s+\d+)?|kk|km\d+|gg|sh)(?:\s+pdf)?$/.test(hay)
  ) {
    if (!/אדריכל|קונסטרוק|komot|632/.test(hay)) {
      return { role: "overlay", trade: "unknown", floor, construction: false, geometry: false };
    }
  }
  if (/איטום|בטיחות|הגא|הג״א|\bwp\b|פר 5403|מפ 01/.test(hay)) {
    return { role: "schedule", trade: "unknown", floor, construction: false, geometry: false };
  }
  if (/פיתוח|מדידה|חפיר|יסודות|כלונס|רפסוד|\bsite\b|excavat|foundation|development|\bm48bn000\b/.test(hay)) {
    return { role: "floor", trade: "architectural", floor: floor ?? 0, construction: false, geometry: false };
  }
  if (construction) {
    const detailLike = /\bdt\b|פרטים|חתכ|sta .*cs|\bcs\b|\bsta\b|מדרגות/.test(hay);
    return {
      role: detailLike ? "detail" : "structure",
      trade: /rb|rsb|rst|זיון|ברזל/.test(hay) ? "steel" : "concrete",
      floor: floor ?? 1,
      construction: true,
      geometry: !detailLike && !/רשימ/.test(hay),
    };
  }
  if (/קומה|floor|\bfl\b|\bk\d|קומות|komot|בניה|בנייה|הריסה|חניון|\bkgag\b|\bkk\b|\bkm\d|\ba0\d\d\b|\ba10\d\b|\ba11\d\b|\bm48fl|\bm48bn/.test(hay)) {
    return { role: "floor", trade: "architectural", floor: floor ?? 1, construction: false, geometry: true };
  }
  return { role: "unknown", trade: "unknown", floor, construction: false, geometry: true };
}

function tradeFromHay(hay: string, construction: boolean): PlanKind {
  if (/אלומינ|aluminium|aluminum/.test(hay)) return "aluminum";
  if (/דלת|door/.test(hay)) return "doors";
  if (/צבע|finish|גמר/.test(hay)) return "paint";
  if (construction || /ברזל|זיון|שלד/.test(hay)) return "concrete";
  return "architectural";
}
