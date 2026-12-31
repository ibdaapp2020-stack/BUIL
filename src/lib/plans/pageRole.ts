export type PlanPageRole = "floor" | "overlay" | "skip" | "unknown";

export interface ClassifiedPlanPage {
  pageNumber: number;
  role: PlanPageRole;
  text: string;
  floor: number;
  priority: number;
}

function normalize(text: string): string {
  return text.replace(/\s+/g, " ").toLowerCase();
}

function sheetLabel(text: string): string {
  const hay = normalize(text);
  const matches = [...hay.matchAll(/(?:תכנית|תוכנית)\s+(.{0,36})/g)];
  const last = matches.at(-1)?.[0] ?? "";
  return `${last} ${hay.slice(-220)}`;
}

export function detectPlanPageFloor(text: string, pageNumber: number): number {
  const hay = sheetLabel(text);
  if (/תכנית גג|תוכנית גג|קומה\s*ב|קומה ב'|floor\s*2|second floor/.test(hay)) return 2;
  if (/מרתף|קומת מרתף|basement/.test(hay)) return 0;
  const numbered = hay.match(/קומה\s*(\d+)/) ?? hay.match(/floor\s*(\d+)/);
  if (numbered?.[1]) return Number(numbered[1]);
  return pageNumber > 0 ? 1 : 1;
}

export function classifyPlanPageText(text: string, pageNumber: number): ClassifiedPlanPage {
  const hay = normalize(text);
  const title = sheetLabel(text);
  const floor = detectPlanPageFloor(text, pageNumber);
  if (/(?:^|\s)פרטים(?:\s|$)|detail sheet/.test(title) && !/הריסה|בניה|בנייה|פיתוח|גג/.test(title)) {
    return { pageNumber, role: "skip", text, floor, priority: 0 };
  }
  if (/חתך|חתכים|חתחים|חזיתות|חזית צפונית|חזית דרומית|חזית מזרחית|חזית מערבית|section|elevation/.test(title)) {
    return { pageNumber, role: "skip", text, floor, priority: 0 };
  }
  if (/חשמל|אינסטלציה|אינסטל/.test(title) && !/הריסה|בניה|בנייה|פיתוח|גג|מצב קיים/.test(title)) {
    return { pageNumber, role: "overlay", text, floor, priority: 1 };
  }
  if (/בניה|בנייה/.test(title)) {
    return { pageNumber, role: "floor", text, floor, priority: 5 };
  }
  if (/הריסה|מצב קיים/.test(title)) {
    return { pageNumber, role: "floor", text, floor, priority: 4 };
  }
  if (/פיתוח|פתחים/.test(title)) {
    return { pageNumber, role: "floor", text, floor, priority: 3 };
  }
  if (/תכנית גג|תוכנית גג|(?:^|\s)גג(?:\s|$)/.test(title)) {
    return { pageNumber, role: "floor", text, floor, priority: 3 };
  }
  if (/תכנית|תוכנית|קומה|דירה|אדריכל|שינה|סלון|מטבח|ממ["״']?ד|מחסן/.test(title) || /שינה|סלון|מטבח/.test(hay)) {
    return { pageNumber, role: "floor", text, floor, priority: 4 };
  }
  return { pageNumber, role: "unknown", text, floor, priority: 2 };
}

export function selectPagesForAnalysis(pages: ClassifiedPlanPage[], limit = 4): ClassifiedPlanPage[] {
  const usable = pages.filter((page) => page.role !== "skip");
  const floors = usable.filter((page) => page.role === "floor" || page.role === "unknown");
  const overlays = usable.filter((page) => page.role === "overlay");
  const pool = floors.length > 0 ? floors : overlays.length > 0 ? overlays : pages;
  const ranked = [...pool].sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return a.pageNumber - b.pageNumber;
  });
  const picked = ranked.slice(0, limit);
  if (picked.length === 0 && pages[0]) return [pages[0]];
  return picked.sort((a, b) => a.pageNumber - b.pageNumber);
}
