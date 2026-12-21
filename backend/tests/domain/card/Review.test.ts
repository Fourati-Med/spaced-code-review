import { describe, expect, it } from "vitest";
import { Card, type Level } from "../../../src/domain/card/Card";
import { MetricCode } from "../../../src/domain/metric/Metric";
import { MetricCatalog } from "../../../src/domain/metric/MetricCatalog";

describe("Vigie", () => {
  describe("Card.review", () => {
    const reviewDate = "2026-03-15";
    const props = {
      id: "id-1",
      module: "src/order/OrderService.ts",
      metric: MetricCatalog.findByCode(MetricCode.CyclomaticComplexity)!,
      threshold: 10,
      tags: ["back", "domain"],
      lastReviewDate: "2026-03-01",
    };
    const cardAt = (level: Level) => Card.restore({ ...props, level });

    describe.each([
      ["LEVEL_1", "LEVEL_2", "LEVEL_1"],
      ["LEVEL_2", "LEVEL_3", "LEVEL_1"],
      ["LEVEL_3", "LEVEL_4", "LEVEL_2"],
      ["LEVEL_4", "LEVEL_5", "LEVEL_3"],
      ["LEVEL_5", "LEVEL_6", "LEVEL_4"],
      ["LEVEL_6", "STABILIZED", "LEVEL_5"],
    ] as const)("from %s", (level, advanced, decreased) => {
      it("advances on conformity", () => {
        const outcome = cardAt(level).review({ measuredValue: 10, reviewDate });

        expect(outcome.previousLevel).toBe(level);
        expect(outcome.card.level).toBe(advanced);
        expect(outcome.waived).toBe(false);
      });

      it("drops one level for a minor deviation, stopping at level 1", () => {
        const outcome = cardAt(level).review({ measuredValue: 12, reviewDate });

        expect(outcome.card.level).toBe(decreased);
        expect(outcome.waived).toBe(false);
      });

      it("returns to level 1 for a major deviation", () => {
        const outcome = cardAt(level).review({ measuredValue: 13, reviewDate });

        expect(outcome.card.level).toBe("LEVEL_1");
      });
    });

    it.each([
      ["LEVEL_3", 12, "LEVEL_4"],
      ["LEVEL_4", 13, "LEVEL_5"],
      ["LEVEL_6", 13, "STABILIZED"],
    ] as const)("waives a deviation at %s for %d", (level, measuredValue, next) => {
      const original = cardAt(level);
      const evaluation = original.evaluate(measuredValue);

      const outcome = original.review({
        measuredValue,
        reviewDate,
        decision: "FORCE_CONFORMITY",
      });

      expect(outcome.waived).toBe(true);
      expect(outcome.previousLevel).toBe(level);
      expect(outcome.card.level).toBe(next);
      expect(outcome.card.lastReviewDate).toBe(reviewDate);
      expect(outcome.evaluation).toStrictEqual(evaluation);
    });

    it("does not count an unnecessary waiver", () => {
      const outcome = cardAt("LEVEL_2").review({
        measuredValue: 9,
        reviewDate,
        decision: "FORCE_CONFORMITY",
      });

      expect(outcome.waived).toBe(false);
      expect(outcome.card.level).toBe("LEVEL_3");
      expect(outcome.evaluation.conformity).toBe("CONFORM");
    });

    it("rejects further reviews after stabilization", () => {
      const stabilized = cardAt("LEVEL_6").review({ measuredValue: 9, reviewDate }).card;

      expect(() => stabilized.review({ measuredValue: 9, reviewDate })).toThrow(
        "A stabilized card cannot be reviewed.",
      );
    });

    it.each([-1, NaN, Infinity, -Infinity])("cannot waive invalid value %s", (measuredValue) => {
      const card = cardAt("LEVEL_3");

      expect(() =>
        card.review({ measuredValue, reviewDate, decision: "FORCE_CONFORMITY" }),
      ).toThrow(RangeError);
    });

    it("records the supplied date on a new card even when the level stays the same", () => {
      const original = cardAt("LEVEL_1");
      const { card } = original.review({ measuredValue: 13, reviewDate });

      expect(card).not.toBe(original);
      expect(card).toEqual({ ...props, level: "LEVEL_1", lastReviewDate: reviewDate });
      expect(original).toEqual({ ...props, level: "LEVEL_1" });
    });

    it("evolves two cards independently and preserves their original states", () => {
      const first = cardAt("LEVEL_3");
      const second = Card.restore({ ...props, id: "id-2", level: "LEVEL_3" });

      const advanced = first.review({ measuredValue: 0, reviewDate }).card;
      const reset = second.review({ measuredValue: 15, reviewDate }).card;

      expect(advanced.level).toBe("LEVEL_4");
      expect(reset.level).toBe("LEVEL_1");
      expect(first).toEqual({ ...props, level: "LEVEL_3" });
      expect(second).toEqual({ ...props, id: "id-2", level: "LEVEL_3" });
    });
  });
});
