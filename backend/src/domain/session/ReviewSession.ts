import { CardNotProposedError, RepeatedReviewError } from "./Errors";
import type { Card } from "../card/Card";

interface SessionStart {
  readonly date: string;
  readonly cards: readonly Card[];
  readonly previous?: NightWatch | undefined;
}

function selectCardIds({ date, cards, previous }: SessionStart): readonly string[] {
  const pending = new Set(previous?.unreviewedCardIds);
  const selected = new Set<string>();

  for (const card of cards) {
    if (card.isStabilized()) {
      continue;
    }
    if (pending.has(card.id) || card.isDueOn(date)) {
      selected.add(card.id);
    }
  }
  return Object.freeze([...selected]);
}

export class NightWatch {
  private constructor(
    readonly date: string,
    readonly proposedCardIds: readonly string[],
    readonly reviewedCardIds: readonly string[],
  ) {
    Object.freeze(this);
  }

  static start(input: SessionStart): NightWatch {
    return new NightWatch(input.date, selectCardIds(input), Object.freeze([]));
  }

  contains(cardId: string): boolean {
    return this.proposedCardIds.includes(cardId);
  }

  get unreviewedCardIds(): readonly string[] {
    const reviewed = new Set(this.reviewedCardIds);
    return Object.freeze(this.proposedCardIds.filter((id) => !reviewed.has(id)));
  }

  recordReview(cardId: string): NightWatch {
    if (!this.contains(cardId)) {
      throw new CardNotProposedError("Card was not proposed for this session.");
    }
    if (this.reviewedCardIds.includes(cardId)) {
      throw new RepeatedReviewError("Card already reviewed in this session.");
    }

    return new NightWatch(
      this.date,
      this.proposedCardIds,
      Object.freeze([...this.reviewedCardIds, cardId]),
    );
  }
}

export { NightWatch as ReviewSession };
