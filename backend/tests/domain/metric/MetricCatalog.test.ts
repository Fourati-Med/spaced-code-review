import { describe, it, expect } from "vitest";
import { MetricCatalog } from "../../../src/domain/metric/MetricCatalog";

describe("Vigie", () => {
  describe("MetricCatalog", () => {
    it("should contain five metrics", () => {
      expect(MetricCatalog.getAll()).toHaveLength(5);
    });

    it("should find a metric by its code", () => {
      const metric = MetricCatalog.findByCode("TEST_COVERAGE");

      expect(metric?.code).toBe("TEST_COVERAGE");
      expect(metric?.comparison).toBe("AT_LEAST");
    });

    it("should return undefined for an unknown metric", () => {
      expect(MetricCatalog.findByCode("UNKNOWN")).toBeUndefined();
    });

    it("should use the correct comparison for complexity", () => {
      const metric = MetricCatalog.findByCode("CYCLOMATIC_COMPLEXITY");

      expect(metric?.comparison).toBe("AT_MOST");
    });
  });
});
