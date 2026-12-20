import { Card } from "../../domain/card/Card";
import { CardRepository } from "../../domain/card/CardRepository";

export class InMemoryCardRepository implements CardRepository {
  private readonly cards = new Map<string, Card>();

  constructor(initialCards: Card[] = []) {
    initialCards.forEach((card) => this.cards.set(card.id, card));
  }

  async save(card: Card): Promise<void> {
    this.cards.set(card.id, card);
  }

  async findAll(): Promise<Card[]> {
    return [...this.cards.values()];
  }

  async findByTags(tags: string[]): Promise<Card[]> {
    const cards = await this.findAll();
    if (tags.length === 0) {
      return cards;
    }
    return cards.filter((card) => tags.some((tag) => card.tags.includes(tag)));
  }

  async findById(id: string): Promise<Card | undefined> {
    return this.cards.get(id);
  }
}
