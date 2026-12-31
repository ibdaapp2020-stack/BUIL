import { describe, expect, it } from "vitest";
import { classifyPlanPageText, selectPagesForAnalysis } from "./pageRole";

const notes = `
הערות
יש לבצע ממ"ד על פי גליונות ופרטי הג"א
על פי פרט אדריכל
גובה היציאות לפי יועץ האינסטלציה
בית משפחת זהר
`;

describe("multi-page plan roles", () => {
  it("keeps floor plans and skips sections and details", () => {
    expect(classifyPlanPageText(`${notes} תכנית מצב קיים והריסה`, 1).role).toBe("floor");
    expect(classifyPlanPageText(`${notes} תכנית בניה`, 3).role).toBe("floor");
    expect(classifyPlanPageText(`${notes} תכנית פיתוח`, 2).role).toBe("floor");
    expect(classifyPlanPageText(`${notes} תכנית גג`, 4).role).toBe("floor");
    expect(classifyPlanPageText(`${notes} חתכים חתך 2-2`, 5).role).toBe("skip");
    expect(classifyPlanPageText(`${notes} חזיתות חזית צפונית`, 6).role).toBe("skip");
    expect(classifyPlanPageText(`${notes} הפסולת תיאסף בחזית המבנה תכנית מצב קיים והריסה`, 1).role).toBe("floor");
    expect(classifyPlanPageText(`${notes} פרטים`, 9).role).toBe("skip");
    expect(classifyPlanPageText(`${notes} תכנית חשמל`, 8).role).toBe("overlay");
  });

  it("analyzes floor pages and leaves overlays out when a floor plan exists", () => {
    const selected = selectPagesForAnalysis([
      classifyPlanPageText(`${notes} תכנית מצב קיים והריסה`, 1),
      classifyPlanPageText(`${notes} תכנית פיתוח`, 2),
      classifyPlanPageText(`${notes} תכנית בניה`, 3),
      classifyPlanPageText(`${notes} תכנית גג`, 4),
      classifyPlanPageText(`${notes} חתכים`, 5),
      classifyPlanPageText(`${notes} חזיתות`, 6),
      classifyPlanPageText(`${notes} אינסטלציה`, 7),
      classifyPlanPageText(`${notes} חשמל`, 8),
      classifyPlanPageText(`${notes} פרטים`, 9),
    ]);
    expect(selected.map((page) => page.pageNumber)).toEqual([1, 2, 3, 4]);
    expect(selected.every((page) => page.role === "floor")).toBe(true);
  });
});
