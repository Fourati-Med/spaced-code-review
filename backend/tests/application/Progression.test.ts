import { expect, it } from "vitest";
import { applicationFor } from "../../src/application/Application";
import { inMemoryWorkspace } from "../../src/infrastructure/persistence/InMemoryWorkspace";
import { FakeClock } from "../infrastructure/clock/FakeClock";

it("waits every calendar interval from level 1 through stabilization", async () => {
  const clock = new FakeClock("2024-02-27");
  const app = applicationFor(inMemoryWorkspace(), clock);
  const card = await app.createCard({ module: "orders", metric: "TEST_COVERAGE", threshold: 80 });
  const session = await app.startReviewSession();
  expect(session.cards).toEqual([card]);

  // A minor deviation establishes a last review date while keeping level 1.
  const first = await app.reviewCard({ cardId: card.id, measuredValue: 72 });
  expect(first.card).toMatchObject({ level: "LEVEL_1", lastReviewDate: "2024-02-27" });

  const dueDates = [
    ["2024-02-28", "LEVEL_2"],
    ["2024-03-01", "LEVEL_3"],
    ["2024-03-04", "LEVEL_4"],
    ["2024-03-09", "LEVEL_5"],
    ["2024-03-17", "LEVEL_6"],
    ["2024-03-30", "STABILIZED"],
  ] as const;

  for (const [due, level] of dueDates) {
    do {
      const next = new Date(clock.today());
      next.setUTCDate(next.getUTCDate() + 1);
      clock.date = next.toISOString().slice(0, 10);
      const { cards } = await app.startReviewSession();
      expect(cards.map((item) => item.id), clock.date).toEqual(clock.date === due ? [card.id] : []);
    } while (clock.date < due);

    const outcome = await app.reviewCard({ cardId: card.id, measuredValue: 85 });
    expect(outcome.card).toMatchObject({ level, lastReviewDate: due });
  }

  clock.date = "2025-03-30";
  expect((await app.startReviewSession()).cards).toEqual([]);
});

it("schedules two level 2 cards from their own review dates", async () => {
  const clock = new FakeClock("2026-03-01");
  const app = applicationFor(inMemoryWorkspace(), clock);
  const input = { metric: "TEST_COVERAGE", threshold: 80 };

  for (const date of ["2026-03-01", "2026-03-02"]) {
    clock.date = date;
    const card = await app.createCard({ ...input, module: "orders-" + date });
    expect((await app.startReviewSession()).cards).toEqual([card]);
    const result = await app.reviewCard({ cardId: card.id, measuredValue: 85 });
    expect(result.card).toMatchObject({ level: "LEVEL_2", lastReviewDate: date });
  }

  clock.date = "2026-03-03";
  const { cards } = await app.startReviewSession();
  expect(cards.map((card) => card.lastReviewDate)).toEqual(["2026-03-01"]);
});
