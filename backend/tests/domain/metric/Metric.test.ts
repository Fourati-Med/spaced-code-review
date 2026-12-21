import { describe, it, expect } from "vitest";
import { Metric, MetricCode } from "../../../src/domain/metric/Metric";

describe("Vigie", () => {
  describe("Metric", () => {
    it("should accept a test coverage above the threshold", () => {
      const metric = new Metric(
        MetricCode.TestCoverage,
        "Test coverage",
        "%",
        "AT_LEAST",
      );

      expect(metric.isConform(85, 80)).toBe(true);
    });

    it("should reject a test coverage below the threshold", () => {
      const metric = new Metric(
        MetricCode.TestCoverage,
        "Test coverage",
        "%",
        "AT_LEAST",
      );

      expect(metric.isConform(70, 80)).toBe(false);
    });

    it("should accept a complexity below the threshold", () => {
      const metric = new Metric(
        MetricCode.CyclomaticComplexity,
        "Complexity",
        "",
        "AT_MOST",
      );

      expect(metric.isConform(8, 10)).toBe(true);
    });

    it("should reject a complexity above the threshold", () => {
      const metric = new Metric(
        MetricCode.CyclomaticComplexity,
        "Complexity",
        "",
        "AT_MOST",
      );

      expect(metric.isConform(12, 10)).toBe(false);
    });

    it("should accept a measure equal to the threshold", () => {
      const metric = new Metric(
        MetricCode.CyclomaticComplexity,
        "Complexity",
        "",
        "AT_MOST",
      );

      expect(metric.isConform(10, 10)).toBe(true);
    });
  });
});
