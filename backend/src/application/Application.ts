import type { CardRepository } from "../domain/card/CardRepository";
import type { HourglassPort } from "../domain/clock/HourglassPort";
import type { ReviewSessionRepository } from "../domain/session/ReviewSessionRepository";
import { cardOperations, type CardOperations } from "./Cards";
import { reviewOperations, type ReviewCommit, type ReviewOperations } from "./Reviews";
import { startReviewSession, type StartReviewSession } from "./StartReviewSession";

export interface Application extends CardOperations, ReviewOperations {
  startReviewSession: StartReviewSession;
}

// Today the backend shares one anonymous workspace. An identity adapter can
// later select an owner's repositories before any operation is invoked.
export interface Workspace {
  readonly cards: CardRepository;
  readonly sessions: ReviewSessionRepository;
  readonly commit: ReviewCommit;
}

export type WorkspaceForOwner = (authenticatedOwnerId: string) => Workspace;
export type ReviewReminderPort = (ownerId: string, reviewDate: string) => Promise<void>;

export function applicationFor(workspace: Workspace, clock: HourglassPort): Application {
  const { cards, sessions, commit } = workspace;
  return {
    ...cardOperations(cards),
    startReviewSession: startReviewSession({ cards, sessions, clock }),
    ...reviewOperations({ cards, sessions, clock, commit }),
  };
}
