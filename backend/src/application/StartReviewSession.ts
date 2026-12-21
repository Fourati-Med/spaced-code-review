import type { Card } from "../domain/card/Card";
import type { CardRepository } from "../domain/card/CardRepository";
import type { HourglassPort } from "../domain/clock/HourglassPort";
import { ReviewSession } from "../domain/session/ReviewSession";
import type { ReviewSessionRepository } from "../domain/session/ReviewSessionRepository";

interface Dependencies {
  cards: Pick<CardRepository, "findAll">;
  sessions: Pick<ReviewSessionRepository, "findPrevious" | "create">;
  clock: HourglassPort;
}

export type StartReviewSession = (date?: string) => Promise<{
  date: string;
  cards: Card[];
}>;

function validateDate(date: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(date).toISOString().slice(0, 10) !== date) {
    throw new RangeError("Expected a valid YYYY-MM-DD date.");
  }
}

// Explicit dates select a session day. Reviews always use the clock's UTC day.
export function startReviewSession({ cards, sessions, clock }: Dependencies): StartReviewSession {
  return async (date = clock.today()) => {
    validateDate(date);
    const [available, previous] = await Promise.all([
      cards.findAll(),
      sessions.findPrevious(date),
    ]);
    const session = ReviewSession.start({ date, cards: available, previous });
    const byId = new Map(available.map((card) => [card.id, card]));
    const proposed = session.proposedCardIds.map((id) => byId.get(id)!);

    await sessions.create(session);
    return { date, cards: proposed };
  };
}
