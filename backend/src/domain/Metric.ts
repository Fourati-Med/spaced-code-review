export type Comparison = "AT_LEAST" | "AT_MOST";

export class Metric {
    constructor(
        public readonly code: string,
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