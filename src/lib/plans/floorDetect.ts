function normalize(text: string): string {
  return text.replace(/\s+/g, " ").toLowerCase();
}

export function detectFloorNumber(text: string, fileName = "", fallback = 1): number {
  const hay = normalize(`${fileName} ${text}`);
  const basement = hay.match(/מרתף\s*-?\s*(\d+)/) ?? hay.match(/basement\s*-?\s*(\d+)/);
  if (basement?.[1]) return -Number(basement[1]);
  if (/קומת קרקע|קומה קרקע|קרקע|ground floor/.test(hay) && !/קומה\s*[1-9]/.test(hay)) return 0;
  if (/תכנית גג|תוכנית גג|קומת גג/.test(hay) && !/קומה\s*\d+/.test(hay)) return 90;
  if (/קומה\s*ב['׳']?|second floor|floor\s*2\b/.test(hay) && !/קומה\s*\d{2}/.test(hay)) return 2;
  const numbered = hay.match(/קומה\s*(\d{1,2})/) ?? hay.match(/floor\s*(\d{1,2})/);
  if (numbered?.[1]) return Number(numbered[1]);
  return fallback;
}

export function isConstructionPlan(text: string, fileName = ""): boolean {
  const hay = normalize(`${fileName} ${text}`);
  return (
    hay.includes("קונסטרוק") ||
    hay.includes("ברזל וגיאומטריה") ||
    hay.includes("תוכנית ברזל") ||
    hay.includes("תכנית ברזל") ||
    hay.includes("זיון") ||
    /(?:^|[^a-z])bar[_-]?\d/.test(hay) ||
    hay.includes("construction")
  );
}

export function floorLabel(floorNo: number): string {
  if (floorNo < 0) return `מרתף ${floorNo}`;
  if (floorNo === 0) return "קרקע";
  if (floorNo === 80) return "קומה טכנית";
  if (floorNo >= 90) return "גג";
  return `קומה ${floorNo}`;
}
