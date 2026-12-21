import { describe, it, expect } from "vitest";
import { Card, type Level } from "../../../src/domain/card/Card";
import { MetricCatalog } from "../../../src/domain/metric/MetricCatalog";

const MODULE = "src/order/OrderService.ts";

describe("Vigie", () => {
  describe("Card", () => {
    const metric = MetricCatalog.findByCode("CYCLOMATIC_COMPLEXITY")!;

    const input = { id: "id-1", module: MODULE, metric, threshold: 10 };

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
      const card = Card.create(input);

      expect(card.level).toBe("LEVEL_1");
      expect(card.lastReviewDate).toBeNull();
    });

    it("should reject an empty module", () => {
      expect(() => Card.create({ ...input, module: "  " })).toThrow(
        "The module cannot be empty",
      );
    });

    it.each([0, -5, NaN, Infinity])(
      "should reject an invalid threshold (%s)",
      (threshold) => {
        expect(() => Card.create({ ...input, threshold })).toThrow(
          "The threshold must be strictly positive.",
        );
      },
    );

    it("should not be stabilized when created", () => {
      const card = Card.create(input);

      expect(card.isStabilized()).toBe(false);
    });

    it("should not be stabilized at level 6", () => {
      expect(cardAtLevel("LEVEL_6").isStabilized()).toBe(false);
    });

    it("should be stabilized when its level is STABILIZED", () => {
      expect(cardAtLevel("STABILIZED").isStabilized()).toBe(true);
    });

    const props = {
      ...input,
      tags: ["back"],
      level: "LEVEL_6" as const,
      lastReviewDate: "2026-01-01",
    };

    it.each(["", "  "])("should reject a blank module on restore (%j)", (module) => {
      expect(() => Card.restore({ ...props, module })).toThrow(
        "The module cannot be empty",
      );
    });

    it.each([0, -5, NaN, Infinity])(
      "should reject an invalid restored threshold (%s)",
      (threshold) => {
        expect(() => Card.restore({ ...props, threshold })).toThrow(
          "The threshold must be strictly positive.",
        );
      },
    );

    it.each([
      { method: "create", build: (tags: string[]) => Card.create({ ...input, tags }) },
      { method: "restore", build: (tags: string[]) => Card.restore({ ...props, tags }) },
    ])("should protect tags after $method", ({ build }) => {
      const tags = ["back"];
      const card = build(tags);

      tags.push("front");
      expect(card.tags).toEqual(["back"]);
      expect(() => (card.tags as string[]).push("domain")).toThrow(TypeError);
      expect(card.tags).toEqual(["back"]);
    });
  });
});
