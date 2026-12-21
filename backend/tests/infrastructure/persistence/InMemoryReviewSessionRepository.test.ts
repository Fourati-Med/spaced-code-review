import { describe, expect, it } from "vitest";
import { Card } from "../../../src/domain/card/Card";
import { MetricCatalog } from "../../../src/domain/metric/MetricCatalog";
import { ReviewSession } from "../../../src/domain/session/ReviewSession";
import { InMemoryReviewSessionRepository } from "../../../src/infrastructure/persistence/InMemoryReviewSessionRepository";

const date = "2026-03-10";
const card = Card.create({
  id: "a",
  module: "src/a.ts",
  metric: MetricCatalog.findByCode("TEST_COVERAGE")!,
  threshold: 80,
});
const emptySession = (date: string) => ReviewSession.start({ date, cards: [] });

describe("InMemoryReviewSessionRepository", () => {
  it("retrieves a session by date and persists its progress", async () => {
    const repository = new InMemoryReviewSessionRepository();
    expect(await repository.findByDate(date)).toBeUndefined();

    const session = ReviewSession.start({ date, cards: [card] });
    await repository.create(session);
    expect(await repository.findByDate(date)).toBe(session);

    const updated = session.recordReview(card.id);
    await repository.update(updated);
    expect(await repository.findByDate(date)).toBe(updated);
    expect(await repository.findPrevious("2026-03-15")).toBe(updated);
  });

  it("selects the most recent strictly earlier date regardless of insertion order", async () => {
    const repository = new InMemoryReviewSessionRepository();
    const previous = emptySession("2026-02-25");
    await repository.create(emptySession(date));
    await repository.create(emptySession("2025-12-31"));
    await repository.create(previous);
    await repository.create(emptySession("2026-01-03"));
    await repository.create(emptySession("2026-04-01"));

    expect(await repository.findPrevious(date)).toBe(previous);
    expect(await repository.findPrevious("2025-12-31")).toBeUndefined();
  });

  it("accepts only one concurrent creation even for an empty session", async () => {
    const repository = new InMemoryReviewSessionRepository();
    const first = emptySession(date);
    const results = await Promise.allSettled([
      repository.create(first),
      repository.create(emptySession(date)),
    ]);

    expect(results.map((result) => result.status)).toEqual(["fulfilled", "rejected"]);
    expect(await repository.findByDate(date)).toBe(first);
  });

  it("cannot replace an incomplete session with a second creation", async () => {
    const repository = new InMemoryReviewSessionRepository();
    const session = ReviewSession.start({ date, cards: [card] });
    await repository.create(session);

    await expect(repository.create(emptySession(date))).rejects.toThrow("already exists");
    expect(await repository.findByDate(date)).toBe(session);
  });

  it("cannot create a session through update", async () => {
    const repository = new InMemoryReviewSessionRepository();
    await expect(repository.update(emptySession(date))).rejects.toThrow("not found");
  });

  it("rejects changes to proposals and loss of recorded reviews", async () => {
    const repository = new InMemoryReviewSessionRepository();
    const session = ReviewSession.start({ date, cards: [card] });
    await repository.create(session);
    await expect(repository.update(emptySession(date))).rejects.toThrow();
    const other = Card.restore({ ...card, id: "b" });
    const replacement = ReviewSession.start({ date, cards: [other] });
    await expect(repository.update(replacement)).rejects.toThrow("change proposals");
    await repository.update(session.recordReview(card.id));
    await expect(repository.update(session)).rejects.toThrow();
    expect((await repository.findByDate(date))?.reviewedCardIds).toEqual(["a"]);
  });
});
