import type { CardRepository } from "../domain/card/CardRepository";
import { Card } from "../domain/card/Card";
import type { Metric } from "../domain/metric/Metric";
import { MetricCatalog } from "../domain/metric/MetricCatalog";

interface CreateCard {
  module: string;
  metric: string;
  threshold: number;
  tags?: readonly string[];
}

export interface CardOperations {
  getMetrics(): Metric[];
  getCards(tags?: string[]): Promise<Card[]>;
  createCard(input: CreateCard): Promise<Card>;
}

export function cardOperations(
  cards: Pick<CardRepository, "findAll" | "findByTags" | "save">,
  generateId: () => string = () => crypto.randomUUID(),
): CardOperations {
  return {
    getMetrics: () => MetricCatalog.getAll(),

    getCards(tags = []) {
      return tags.length ? cards.findByTags(tags) : cards.findAll();
    },

    async createCard(input) {
      const metric = MetricCatalog.findByCode(input.metric);
      if (!metric) {
        throw new RangeError("Unknown metric.");
      }
      const card = Card.create({ ...input, id: generateId(), metric });
      await cards.save(card);
      return card;
    },
  };
}
