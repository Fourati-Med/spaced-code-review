import type { Card } from "../../domain/card/Card";
import type { Workspace } from "../../application/Application";
import { InMemoryCardRepository } from "./InMemoryCardRepository";
import { InMemoryReviewSessionRepository } from "./InMemoryReviewSessionRepository";

export function inMemoryWorkspace(initialCards: Card[] = []): Workspace {
  const cards = new InMemoryCardRepository(initialCards);
  const sessions = new InMemoryReviewSessionRepository();
  return { cards, sessions, commit: sessions.reviewCommit(cards) };
}
