import type { ReviewSession } from "./ReviewSession";

export interface ReviewSessionRepository {
  findByDate(date: string): Promise<ReviewSession | undefined>;
  findPrevious(date: string): Promise<ReviewSession | undefined>;
  create(session: ReviewSession): Promise<void>;
  update(session: ReviewSession): Promise<void>;
}
