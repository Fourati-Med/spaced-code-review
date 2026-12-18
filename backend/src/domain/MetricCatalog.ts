import { Metric } from "./Metric";

export class MetricCatalog {
    private static readonly metrics: Metric[] = [
        new Metric(
            "TEST_COVERAGE",
            "Couverture de tests",
            "%",
            "AT_LEAST"
        ),
        new Metric(
            "CYCLOMATIC_COMPLEXITY",
            "Complexité cyclomatique maximale",
            "",
            "AT_MOST"
        ),
        new Metric(
            "FUNCTION_LENGTH",
            "Longueur maximale d'une fonction",
            "lignes",
            "AT_MOST"
        ),
        new Metric(
            "PARAMETER_COUNT",
            "Nombre maximal de paramètres",
            "",
            "AT_MOST"
        ),
        new Metric(
            "DUPLICATION_RATE",
            "Taux de duplication",
            "%",
            "AT_MOST"
        )
    ];

    static getAll(): Metric[] {
        return [...this.metrics];
    }

    static findByCode(code: string): Metric | undefined {
        return this.metrics.find(metric => metric.code === code);
    }
}
