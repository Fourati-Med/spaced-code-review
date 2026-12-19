import { Metric, MetricCode } from "./Metric";

export class MetricCatalog {
  private static readonly metrics: Metric[] = [
    new Metric(MetricCode.TestCoverage, "Test coverage", "%", "AT_LEAST"),
    new Metric(
      MetricCode.CyclomaticComplexity,
      "Maximum cyclomatic complexity",
      "",
      "AT_MOST",
    ),
    new Metric(
      MetricCode.FunctionLength,
      "Maximum function length",
      "lines",
      "AT_MOST",
    ),
    new Metric(
      MetricCode.ParameterCount,
      "Maximum number of parameters",
      "",
      "AT_MOST",
    ),
    new Metric(MetricCode.DuplicationRate, "Duplication rate", "%", "AT_MOST"),
  ];

  static getAll(): Metric[] {
    return [...this.metrics];
  }

  static findByCode(code: string): Metric | undefined {
    return this.metrics.find((metric) => metric.code === code);
  }
}