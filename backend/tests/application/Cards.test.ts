import { describe, expect, it, vi } from "vitest";
import { cardOperations } from "../../src/application/Cards";
import { MetricCatalog } from "../../src/domain/metric/MetricCatalog";
import { InMemoryCardRepository } from "../../src/infrastructure/persistence/InMemoryCardRepository";

const input = { module: "orders", metric: "TEST_COVERAGE", threshold: 80 };

describe("card operations", () => {
  it("lists the five catalog metrics", () => {
    const app = cardOperations(new InMemoryCardRepository());
    expect(app.getMetrics()).toEqual(MetricCatalog.getAll());
    expect(app.getMetrics()).toHaveLength(5);
  });

  it("creates and stores a level-one card with a replaceable identifier", async () => {
    const cards = new InMemoryCardRepository();
    const app = cardOperations(cards, () => "fixed");
    const card = await app.createCard(input);
    expect(card).toMatchObject({ id: "fixed", level: "LEVEL_1", tags: [] });
    expect(card.metric.code).toBe(input.metric);
    expect(await cards.findById("fixed")).toBe(card);
  });

  it("generates distinct UUIDs and filters by any matching tag once", async () => {
    const app = cardOperations(new InMemoryCardRepository());
    const first = await app.createCard({ ...input, tags: ["back", "domain"] });
    const second = await app.createCard({ ...input, tags: ["front"] });
    const third = await app.createCard(input);
    expect(first.id).toMatch(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
    expect(first.id).not.toBe(second.id);
    expect(await app.getCards()).toEqual([first, second, third]);
    expect(await app.getCards([])).toEqual([first, second, third]);
    expect(await app.getCards(["back", "domain", "front"])).toEqual([first, second]);
  });

  it.each([{ metric: "UNKNOWN" }, { module: " " }, { threshold: 0 }])(
    "rejects invalid input %o before saving",
    async (invalid) => {
      const save = vi.fn();
      const app = cardOperations({ save, findAll: vi.fn(), findByTags: vi.fn() });
      await expect(app.createCard({ ...input, ...invalid })).rejects.toThrow(RangeError);
      expect(save).not.toHaveBeenCalled();
    },
  );
});
