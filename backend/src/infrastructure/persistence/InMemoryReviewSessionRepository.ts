import type { ReviewCommit } from "../../application/Reviews";
import type { InMemoryCardRepository } from "./InMemoryCardRepository";
import { DuplicateSessionError } from "../../domain/session/Errors";
import type { ReviewSession } from "../../domain/session/ReviewSession";
import type { ReviewSessionRepository } from "../../domain/session/ReviewSessionRepository";

export class InMemoryReviewSessionRepository implements ReviewSessionRepository {
  private readonly sessions = new Map<string, ReviewSession>();

  async findByDate(date: string): Promise<ReviewSession | undefined> {
    return this.sessions.get(date);
  }

  async findPrevious(date: string): Promise<ReviewSession | undefined> {
    let previous: ReviewSession | undefined;
    for (const session of this.sessions.values()) {
      if (session.date < date && (!previous || session.date > previous.date)) {
        previous = session;
      }
    }
    return previous;
  }

  async create(session: ReviewSession): Promise<void> {
    // Keep the existence check and insertion in the same synchronous turn.
    if (this.sessions.has(session.date)) {
      throw new DuplicateSessionError("A review session already exists for this date.");
    }
    this.sessions.set(session.date, session);
  }

  reviewCommit(cards: InMemoryCardRepository): ReviewCommit {
    return async ({ card, session, updatedCard, updatedSession }) => {
      // No await between checking both snapshots and updating both maps.
      if (this.sessions.get(session.date) !== session) {
        return false;
      }
      if (!cards.replaceIfCurrent(card, updatedCard)) {
        return false;
      }
      this.sessions.set(session.date, updatedSession);
      return true;
    };
  }

  async update(session: ReviewSession): Promise<void> {
    const current = this.sessions.get(session.date);
    if (!current) {
      throw new Error("Review session not found.");
    }

    const proposed = new Set(session.proposedCardIds);
    const reviewed = new Set(session.reviewedCardIds);
    if (
      proposed.size !== current.proposedCardIds.length ||
      current.proposedCardIds.some((id) => !proposed.has(id)) ||
      current.reviewedCardIds.some((id) => !reviewed.has(id))
    ) {
      throw new Error("Cannot change proposals or discard recorded reviews.");
    }
    this.sessions.set(session.date, session);
  }
}
