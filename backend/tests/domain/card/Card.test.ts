import { describe, it, expect } from "vitest";
import { Card,type Level  } from "../../../src/domain/card/Card";
import { MetricCatalog } from "../../../src/domain/metric/MetricCatalog";
    
const MODULE = "src/order/OrderService.ts";

describe("Vigie > Card", () => {
  const metric = MetricCatalog.findByCode("CYCLOMATIC_COMPLEXITY")!;

  const cardAtLevel = (level: Level): Card =>
    Card.restore({
      id: "id-1",
      module: "src/a.ts",
      metric,
      threshold: 10,
      tags: [],
      level,
      lastReviewDate: null,
    });

  it("should be created at level 1 without any review date", () => {
    const card = Card.create("id-1", "src/order/OrderService.ts", metric, 10);

    expect(card.level).toBe("LEVEL_1");
    expect(card.lastReviewDate).toBeNull();
  });

  it("should reject an empty module", () => {
    expect(() => Card.create("id-1", "  ", metric, 10)).toThrow("The module cannot be empty");
  });

  it.each([0, -5])(
  "should reject a threshold that is not strictly positive (%d)",
  (invalidThreshold: number) => {
    expect(() =>
      Card.create("id-1",MODULE, metric, invalidThreshold),
    ).toThrow("The threshold must be strictly positive.");
  },
);

  it("should not be stabilized when created", () => {
    const card = Card.create("id-1",MODULE, metric, 10);

    expect(card.isStabilized()).toBe(false);
  });

  it("should not be stabilized at level 6", () => {
    expect(cardAtLevel("LEVEL_6").isStabilized()).toBe(false);
  });

  it("should be stabilized when its level is STABILIZED", () => {
    expect(cardAtLevel("STABILIZED").isStabilized()).toBe(true);
  });

});