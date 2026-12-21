import { describe, expect, it } from "vitest";
import { Card } from "../../../src/domain/card/Card";
import { type Metric, MetricCode } from "../../../src/domain/metric/Metric";
import { MetricCatalog } from "../../../src/domain/metric/MetricCatalog";

describe("Vigie", () => {
  describe("Card.evaluate", () => {
    const coverage = MetricCatalog.findByCode(MetricCode.TestCoverage)!;
    const complexity = MetricCatalog.findByCode(MetricCode.CyclomaticComplexity)!;
    const cardFor = (metric: Metric, threshold: number) =>
      Card.create({ id: "id-1", module: "src/a.ts", metric, threshold });

    it.each([
      [0.57, 0.684],
      [5.7e-12, 6.84e-12],
    ])("recognizes exactly 20% above %s", (threshold, measurement) => {
      const result = cardFor(complexity, threshold).evaluate(measurement);
      expect(result.deviationRate).toBe(0.2);
      expect(result.conformity).toBe("MINOR_DEVIATION");
    });

    it("keeps a decimal just above the boundary major", () => {
      expect(cardFor(complexity, 0.57).evaluate(0.6840000000000002).conformity)
        .toBe("MAJOR_DEVIATION");
    });

    it("rejects a ratio that cannot be represented in JSON", () => {
      expect(() => cardFor(complexity, Number.MIN_VALUE).evaluate(1)).toThrow(RangeError);
    });

    it("protects the card and the shared catalog metric at runtime", () => {
      const card = cardFor(complexity, 10);
      expect(Object.isFrozen(card)).toBe(true);
      expect(Object.isFrozen(card.metric)).toBe(true);
    });

    it.each([
      { metric: coverage, measuredValue: 90 },
      { metric: coverage, measuredValue: 80 },
      { metric: complexity, measuredValue: 80 },
      { metric: complexity, measuredValue: 0 },
    ])("returns zero deviation for $metric.comparison 80 with $measuredValue", ({
      metric,
      measuredValue,
    }) => {
      expect(cardFor(metric, 80).evaluate(measuredValue)).toStrictEqual({
        measuredValue,
        threshold: 80,
        comparison: metric.comparison,
        deviationRate: 0,
        conformity: "CONFORM",
      });
    });

    it.each([
      [coverage, 80, 72, 0.1, "MINOR_DEVIATION"],
      [complexity, 10, 11.5, 0.15, "MINOR_DEVIATION"],
      [coverage, 80, 64, 0.2, "MINOR_DEVIATION"],
      [complexity, 10, 12, 0.2, "MINOR_DEVIATION"],
      [coverage, 0.1, 0.08, 0.2, "MINOR_DEVIATION"],
      [complexity, 0.7, 0.84, 0.2, "MINOR_DEVIATION"],
      [coverage, 80, 63.999999, 0.2000000125, "MAJOR_DEVIATION"],
      [complexity, 10, 12.000001, 0.2000001, "MAJOR_DEVIATION"],
      [coverage, 80, 0, 1, "MAJOR_DEVIATION"],
      [complexity, 10, 25, 1.5, "MAJOR_DEVIATION"],
    ] as const)(
      "evaluates %o with threshold %d and measurement %d",
      (metric, threshold, measuredValue, rate, conformity) => {
        const result = cardFor(metric, threshold).evaluate(measuredValue);

        expect(result.conformity).toBe(conformity);
        expect(result.deviationRate).toBeCloseTo(rate, 14);
        expect(result.comparison).toBe(metric.comparison);
        expect(result.threshold).toBe(threshold);
        expect(result.measuredValue).toBe(measuredValue);
      },
    );

    it("reports the exact decimal limit despite subtraction roundoff", () => {
      expect(cardFor(coverage, 0.1).evaluate(0.08).deviationRate).toBe(0.2);
    });

    it("distinguishes the next representable measurement above 12", () => {
      const result = cardFor(complexity, 10).evaluate(12.000000000000002);
      expect(result.conformity).toBe("MAJOR_DEVIATION");
    });

    it.each([-0.01, NaN, Infinity, -Infinity])("rejects %s", (measurement) => {
      const card = cardFor(coverage, 80);
      expect(() => card.evaluate(measurement)).toThrow(RangeError);
    });

    it("returns an immutable evaluation and leaves the reviewed card unchanged", () => {
      const props = {
        id: "id-1",
        module: "src/a.ts",
        metric: coverage,
        threshold: 80,
        tags: ["back"],
        level: "LEVEL_4" as const,
        lastReviewDate: "2026-01-01",
      };
      const card = Card.restore(props);

      const result = card.evaluate(20);

      expect(Object.isFrozen(result)).toBe(true);
      expect(card).toEqual(props);
    });
  });
});
