import { Card } from "./Card";

export interface CardRepository {
  save(card: Card): Promise<void>;
  findAll(): Promise<Card[]>;
  findByTags(tags: string[]): Promise<Card[]>;
  findById(id: string): Promise<Card | undefined>;
}
