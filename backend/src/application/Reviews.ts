import type { Card, Evaluation, Review, ReviewOutcome } from "../domain/card/Card";
import type { CardRepository } from "../domain/card/CardRepository";
import type { HourglassPort } from "../domain/clock/HourglassPort";
import type { ReviewSession } from "../domain/session/ReviewSession";
import type { ReviewSessionRepository } from "../domain/session/ReviewSessionRepository";

export class CardNotFoundError extends Error {}
export class NoSessionError extends Error {}

interface Measurement {
  cardId: string;
  measuredValue: number;
}

export interface ReviewOperations {
  evaluateMeasurement(input: Measurement): Promise<Evaluation>;
  reviewCard(input: Measurement & Pick<Review, "decision">): Promise<ReviewOutcome>;
}

// Apply both changes atomically. False means a snapshot changed and must be reloaded.
export type ReviewCommit = (changes: {
  card: Card;
  session: ReviewSession;
  updatedCard: Card;
  updatedSession: ReviewSession;
}) => Promise<boolean>;

interface Dependencies {
  cards: Pick<CardRepository, "findById">;
  sessions: Pick<ReviewSessionRepository, "findByDate">;
  clock: HourglassPort;
  commit: ReviewCommit;
}

export function reviewOperations({ cards, sessions, clock, commit }: Dependencies): ReviewOperations {
  async function requireCard(id: string): Promise<Card> {
    const card = await cards.findById(id);
    if (!card) {
      throw new CardNotFoundError("Card not found.");
    }
    return card;
  }

  return {
    async evaluateMeasurement({ cardId, measuredValue }) {
      const card = await requireCard(cardId);
      return card.evaluate(measuredValue);
    },

    async reviewCard({ cardId, ...review }) {
      const reviewDate = clock.today();
      while (true) {
        const card = await requireCard(cardId);
        const session = await sessions.findByDate(reviewDate);
        if (!session) {
          throw new NoSessionError("No review session for today.");
        }

        const updatedSession = session.recordReview(cardId);
        const outcome = card.review({ ...review, reviewDate });
        if (await commit({ card, session, updatedCard: outcome.card, updatedSession })) {
          return outcome;
        }
      }
    },
  };
}
