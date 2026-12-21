import { describe, it, expect } from "vitest";
import { Card } from "../../../src/domain/card/Card";
import { MetricCatalog } from "../../../src/domain/metric/MetricCatalog";
import { MetricCode } from "../../../src/domain/metric/Metric";
import { InMemoryCardRepository } from "../../../src/infrastructure/persistence/InMemoryCardRepository";

describe("InMemoryCardRepository", () => {
  const MODULE = "src/order/OrderService.ts";
  const metric = MetricCatalog.findByCode(MetricCode.CyclomaticComplexity)!;
  const cardWithTags = (id: string, tags: string[]) =>
    Card.create({ id, module: MODULE, metric, threshold: 10, tags });

  it("should find a saved card by its id", async () => {
    const repository = new InMemoryCardRepository();
    const card = cardWithTags("id-1", []);

    await repository.save(card);

    expect(await repository.findById("id-1")).toBe(card);
  });

  it("should return undefined for an unknown id", async () => {
    const repository = new InMemoryCardRepository();

    expect(await repository.findById("nope")).toBeUndefined();
  });

  it("should replace a card saved twice with the same id", async () => {
    const repository = new InMemoryCardRepository();

    await repository.save(cardWithTags("id-1", ["back"]));
    await repository.save(cardWithTags("id-1", ["front"]));

    expect(await repository.findAll()).toHaveLength(1);
    expect((await repository.findById("id-1"))?.tags).toEqual(["front"]);
  });

  it("should return cards having at least one of the given tags", async () => {
    const repository = new InMemoryCardRepository([
      cardWithTags("id-1", ["back", "domain"]),
      cardWithTags("id-2", ["front"]),
      cardWithTags("id-3", ["infra"]),
    ]);

    const cards = await repository.findByTags(["domain", "front"]);

    expect(cards.map((card) => card.id)).toEqual(["id-1", "id-2"]);
  });

  it("should return every card when no tag is given", async () => {
    const repository = new InMemoryCardRepository([
      cardWithTags("id-1", ["back"]),
      cardWithTags("id-2", ["front"]),
    ]);

    expect(await repository.findByTags([])).toHaveLength(2);
  });
});
