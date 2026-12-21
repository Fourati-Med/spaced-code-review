import { describe, expect, it } from "vitest";
import { Card, type Level } from "../../../src/domain/card/Card";
import { MetricCatalog } from "../../../src/domain/metric/MetricCatalog";

const cardAt = (level: Level, lastReviewDate: string | null) =>
  Card.restore({
    id: "card",
    module: "src/a.ts",
    metric: MetricCatalog.findByCode("TEST_COVERAGE")!,
    threshold: 80,
    tags: [],
    level,
    lastReviewDate,
  });

describe("Vigie", () => {
  describe("Card.isDueOn", () => {
    it.each([
      ["LEVEL_1", "2026-01-01", "2026-01-02"],
      ["LEVEL_2", "2026-01-02", "2026-01-03"],
      ["LEVEL_3", "2026-01-03", "2026-01-04"],
      ["LEVEL_4", "2026-01-05", "2026-01-06"],
      ["LEVEL_5", "2026-01-08", "2026-01-09"],
      ["LEVEL_6", "2026-01-13", "2026-01-14"],
    ] as const)("uses the interval for %s", (level, before, due) => {
      const card = cardAt(level, "2026-01-01");
      expect(card.isDueOn(before)).toBe(false);
      expect(card.isDueOn(due)).toBe(true);
      expect(card.isDueOn("2026-01-29")).toBe(true);
    });

    it.each([
      ["2026-01-31", "2026-02-01", "2026-02-02"],
      ["2026-12-31", "2027-01-01", "2027-01-02"],
      ["2024-02-28", "2024-02-29", "2024-03-01"],
      ["2025-02-28", "2025-03-01", "2025-03-02"],
    ])("counts calendar days from %s", (lastReview, before, due) => {
      const card = cardAt("LEVEL_2", lastReview);
      expect(card.isDueOn(before)).toBe(false);
      expect(card.isDueOn(due)).toBe(true);
    });

    it("includes new cards and excludes stabilized cards", () => {
      expect(cardAt("LEVEL_1", null).isDueOn("2026-01-01")).toBe(true);
      expect(cardAt("STABILIZED", null).isDueOn("2026-01-01")).toBe(false);
    });
  });
});
