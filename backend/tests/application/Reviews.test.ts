import { expect, it, vi } from "vitest";
import { reviewOperations, CardNotFoundError, NoSessionError } from "../../src/application/Reviews";
import { CardNotProposedError, RepeatedReviewError } from "../../src/domain/session/Errors";
import { ReviewSession } from "../../src/domain/session/ReviewSession";
import { lovelace } from "../../src/infrastructure/persistence/Lovelace";
import { InMemoryCardRepository } from "../../src/infrastructure/persistence/InMemoryCardRepository";
import { InMemoryReviewSessionRepository } from "../../src/infrastructure/persistence/InMemoryReviewSessionRepository";
import { FakeClock } from "../infrastructure/clock/FakeClock";

function setup() {
  const available = lovelace();
  const clock = new FakeClock("2026-03-01");
  const cards = new InMemoryCardRepository(available);
  const sessions = new InMemoryReviewSessionRepository();
  const commit = sessions.reviewCommit(cards);
  const app = () => reviewOperations({ clock, cards, sessions, commit });
  const session = ReviewSession.start({ date: clock.today(), cards: available });
  const card = available[0]!;
  const input = { cardId: card.id, measuredValue: 9 };
  return { app, input, cards, sessions, session, clock, card, commit };
}

it("evaluates without a session, writes or review registration", async () => {
  const { app, input, cards, sessions, session, card } = setup();
  const save = vi.spyOn(cards, "save");
  expect(await app().evaluateMeasurement(input)).toEqual(card.evaluate(9));
  await sessions.create(session);
  await app().evaluateMeasurement(input);
  expect(save).not.toHaveBeenCalled();
  expect(await cards.findById(card.id)).toBe(card);
  expect(await sessions.findByDate(session.date)).toBe(session);
});

it("rejects unknown cards for both operations", async () => {
  const { app, input } = setup();
  const unknown = { ...input, cardId: "unknown" };
  await expect(app().evaluateMeasurement(unknown)).rejects.toThrow(CardNotFoundError);
  await expect(app().reviewCard(unknown)).rejects.toThrow(CardNotFoundError);
});

it("uses only today's session even if another dated session exists", async () => {
  const { app, input, sessions, session, clock } = setup();
  await sessions.create(session);
  clock.date = "2026-03-02";
  await expect(app().reviewCard(input)).rejects.toThrow(NoSessionError);
});

it("rejects cards outside the proposal", async () => {
  const { app, input, sessions, clock } = setup();
  await sessions.create(ReviewSession.start({ date: clock.today(), cards: [] }));
  await expect(app().reviewCard(input)).rejects.toThrow(CardNotProposedError);
});

it("persists both changes and preserves the actual evaluation under waiver", async () => {
  const { app, input, cards, sessions, session, card } = setup();
  await sessions.create(session);
  const result = await app().reviewCard({
    ...input, measuredValue: 15, decision: "FORCE_CONFORMITY",
  });
  expect(result).toMatchObject({
    previousLevel: "LEVEL_1", waived: true, evaluation: card.evaluate(15),
    card: { level: "LEVEL_2", lastReviewDate: session.date },
  });
  await expect(app().reviewCard(input)).rejects.toThrow(RepeatedReviewError);
  expect(await cards.findById(card.id)).toBe(result.card);
  expect((await sessions.findByDate(session.date))?.reviewedCardIds).toEqual([card.id]);
});

it("leaves both snapshots untouched on invalid input", async () => {
  const { app, input, cards, sessions, session, card } = setup();
  await sessions.create(session);
  await expect(app().reviewCard({ ...input, measuredValue: -1 })).rejects.toThrow(RangeError);
  expect(await cards.findById(card.id)).toBe(card);
  expect(await sessions.findByDate(session.date)).toBe(session);
});

it("accepts only one duplicate even across independent callers", async () => {
  const { app, input, cards, sessions, session, card } = setup();
  await sessions.create(session);
  const results = await Promise.allSettled([app().reviewCard(input), app().reviewCard(input)]);
  expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
  expect(results).toContainEqual({ status: "rejected", reason: expect.any(RepeatedReviewError) });
  expect((await cards.findById(card.id))?.level).toBe("LEVEL_2");
  expect((await sessions.findByDate(session.date))?.reviewedCardIds).toEqual([card.id]);
});

it("keeps both concurrent reviews of distinct cards", async () => {
  const { app, input, sessions, session } = setup();
  await sessions.create(session);
  await Promise.all(session.proposedCardIds.map((cardId) =>
    app().reviewCard({ ...input, cardId }),
  ));
  expect((await sessions.findByDate(session.date))?.unreviewedCardIds).toEqual([]);
});

it("rejects a stale card snapshot without writing either change", async () => {
  const { cards, sessions, session, card, commit } = setup();
  await sessions.create(session);
  const newer = card.review({ measuredValue: 9, reviewDate: "2026-02-28" }).card;
  await cards.save(newer);
  const applied = await commit({
    card, session, updatedCard: card.review({ measuredValue: 15, reviewDate: session.date }).card,
    updatedSession: session.recordReview(card.id),
  });
  expect(applied).toBe(false);
  expect(await cards.findById(card.id)).toBe(newer);
  expect(await sessions.findByDate(session.date)).toBe(session);
});
