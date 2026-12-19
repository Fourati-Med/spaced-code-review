export type Comparison = "AT_LEAST" | "AT_MOST";

export enum MetricCode {
    TestCoverage = "TEST_COVERAGE",
    CyclomaticComplexity = "CYCLOMATIC_COMPLEXITY",
    FunctionLength = "FUNCTION_LENGTH",
    ParameterCount = "PARAMETER_COUNT",
    DuplicationRate = "DUPLICATION_RATE",
}

export class Metric {
    constructor(
        public readonly code:MetricCode,
        public readonly label: string,
        public readonly unit: string,
        public readonly comparison: Comparison
    ) {}

    isConform(measuredValue: number, threshold: number): boolean {
        if (this.comparison === "AT_LEAST") {
            return measuredValue >= threshold;
        }

        return measuredValue <= threshold;
    }
}