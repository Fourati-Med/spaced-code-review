import { Card } from "../../domain/card/Card";
import { MetricCatalog } from "../../domain/metric/MetricCatalog";
import { MetricCode } from "../../domain/metric/Metric";

export const lovelace = (): Card[] => [
  Card.create(
    "11111111-1111-4111-8111-111111111111",
    "src/order/OrderService.ts",
    MetricCatalog.findByCode(MetricCode.CyclomaticComplexity)!,
    10,
    ["back", "domain"],
  ),
  Card.create(
    "22222222-2222-4222-8222-222222222222",
    "src/ui/Cart.tsx",
    MetricCatalog.findByCode(MetricCode.TestCoverage)!,
    80,
    ["front"],
  ),
];