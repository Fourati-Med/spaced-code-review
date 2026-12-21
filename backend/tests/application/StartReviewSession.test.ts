import { expect, it } from "vitest";
import { startReviewSession } from "../../src/application/StartReviewSession";
import { DuplicateSessionError } from "../../src/domain/session/Errors";
import { ReviewSession } from "../../src/domain/session/ReviewSession";
import { lovelace } from "../../src/infrastructure/persistence/Lovelace";
import { InMemoryCardRepository } from "../../src/infrastructure/persistence/InMemoryCardRepository";
import { InMemoryReviewSessionRepository } from "../../src/infrastructure/persistence/InMemoryReviewSessionRepository";
import { FakeClock } from "../infrastructure/clock/FakeClock";

function setup() {
  const clock = new FakeClock("2026-03-01");
  const sessions = new InMemoryReviewSessionRepository();
  const cards = new InMemoryCardRepository();
  return { clock, sessions, cards, start: startReviewSession({ clock, cards, sessions }) };
}

it("starts on the clock date and rejects a duplicate empty session", async () => {
  const { start, clock } = setup();
  expect(await start()).toEqual({ date: clock.today(), cards: [] });
  await expect(start(clock.today())).rejects.toThrow(DuplicateSessionError);
});

it("uses the supplied date and carries over only the preceding session's pending cards", async () => {
  const { start, sessions, cards } = setup();
  const [first, second] = lovelace();
  const previous = ReviewSession.start({ date: "2026-02-20", cards: [first!, second!] });
  await sessions.create(previous.recordReview(first!.id));
  const review = { measuredValue: 9, reviewDate: "2026-02-20" };
  await cards.save(first!.review(review).card);
  const pending = second!.review({ ...review, measuredValue: 90 }).card;
  await cards.save(pending);
  expect(await start("2026-02-21")).toEqual({ date: "2026-02-21", cards: [pending] });
  expect((await sessions.findByDate("2026-02-21"))?.proposedCardIds).toEqual([pending.id]);
});

it("allows only one simultaneous start", async () => {
  const { start } = setup();
  const results = await Promise.allSettled([start(), start()]);
  expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
  expect(results).toContainEqual({ status: "rejected", reason: expect.any(DuplicateSessionError) });
});

it.each(["2026-02-29", "bad", "2026-03-01T12:00Z"])("rejects invalid date %s", async (date) => {
  const { start, sessions } = setup();
  await expect(start(date)).rejects.toThrow(RangeError);
  expect(await sessions.findByDate(date)).toBeUndefined();
});
