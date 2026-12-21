import { Card } from "../../domain/card/Card";
import { MetricCatalog } from "../../domain/metric/MetricCatalog";
import { MetricCode } from "../../domain/metric/Metric";

export const lovelace = (): Card[] => [
  Card.create({
    id: "11111111-1111-4111-8111-111111111111",
    module: "src/order/OrderService.ts",
    metric: MetricCatalog.findByCode(MetricCode.CyclomaticComplexity)!,
    threshold: 10,
    tags: ["back", "domain"],
  }),
  Card.create({
    id: "22222222-2222-4222-8222-222222222222",
    module: "src/ui/Cart.tsx",
    metric: MetricCatalog.findByCode(MetricCode.TestCoverage)!,
    threshold: 80,
    tags: ["front"],
  }),
];