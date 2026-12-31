import { describe, expect, it } from "vitest";
import { boqAccuracyScore, boqCategory, boqEmoji, formatQty } from "@/utils/boq";
import { humanizeJobError } from "@/utils/jobs";
import { normalizeBbox } from "@/utils/floor-plan";
import { tabIndexFromSegment } from "@/config/routes";

const copy = {
  analysisFailed: "failed",
  errVisionJsonParse: "json",
  errVisionTruncated: "cut",
  errVisionEmpty: "empty",
  errVisionNoResponse: "none",
  errVisionRequestTooLarge: "large",
  errVisionRateLimit: "rate",
  errDwgConversion: "dwg",
  errFileNotFound: "missing",
  analysisTimedOut: "timeout",
};

describe("boq helpers", () => {
  it("classifies Hebrew and English descriptions", () => {
    expect(boqCategory("בטון תקרה")).toBe("concrete");
    expect(boqCategory("Floor tiles")).toBe("tiles");
    expect(boqEmoji("דלתות פנים")).toBe("🚪");
    expect(boqAccuracyScore("concrete slab")).toBe(92);
  });

  it("formats quantities the way the Flutter app did", () => {
    expect(formatQty(1200)).toBe("1,200");
    expect(formatQty(1.5)).toBe("1.50");
    expect(formatQty(null)).toBe("—");
  });
});

describe("job errors and navigation", () => {
  it("maps vision error codes", () => {
    expect(humanizeJobError("VISION_RATE_LIMIT", copy)).toBe("rate");
    expect(humanizeJobError("request_too_large", copy)).toBe("large");
    expect(humanizeJobError(null, copy)).toBe("failed");
  });

  it("maps legacy project routes onto shell tabs", () => {
    expect(tabIndexFromSegment(undefined)).toBe(0);
    expect(tabIndexFromSegment("model")).toBe(3);
    expect(tabIndexFromSegment("boq")).toBe(4);
    expect(tabIndexFromSegment("engineering")).toBe(-1);
    expect(tabIndexFromSegment("export")).toBe(5);
  });

  it("normalizes 0-1 and 0-100 bounding boxes", () => {
    expect(normalizeBbox([0.1, 0.2, 0.4, 0.5])).toEqual([10, 20, 40, 50]);
    expect(normalizeBbox([80, 10, 20, 40])).toEqual([20, 10, 80, 40]);
  });
});
