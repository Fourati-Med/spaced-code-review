import type { Card, Level, Metric, MetricCode } from "../application/ReviewApi";

export const metricNames: Record<MetricCode, string> = {
  CYCLOMATIC_COMPLEXITY: "Complexité cyclomatique",
  TEST_COVERAGE: "Couverture des tests",
  FUNCTION_LENGTH: "Longueur de fonction",
  PARAMETER_COUNT: "Nombre de paramètres",
  DUPLICATION_RATE: "Taux de duplication",
};

export const levelLabel = (level: Level) =>
  level === "STABILIZED" ? "Stabilisée" : "Niveau " + level.slice(-1);

export const formatDate = (date: string, style: "short" | "full" = "short") =>
  new Date(date).toLocaleDateString("fr-FR", { dateStyle: style, timeZone: "UTC" });

export function moduleParts(module: string) {
  const index = Math.max(module.lastIndexOf("/"), module.lastIndexOf("\\")) + 1;
  return { name: module.slice(index) || module, path: module.slice(0, index) };
}

export function thresholdLabel(card: Card, metrics: Metric[]) {
  const metric = metrics.find((item) => item.code === card.metric);
  const operator = metric?.comparison === "AT_MOST" ? "≤" : "≥";
  const unit = metric?.unit === "lines" ? "lignes" : metric?.unit;
  return [operator, String(card.threshold).replace(".", ","), unit].filter(Boolean).join(" ");
}

export const percent = new Intl.NumberFormat("fr-FR", {
  style: "percent", maximumSignificantDigits: 6,
});
