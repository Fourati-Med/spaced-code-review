import { expect, it } from "vitest";
import { applicationFor } from "../../src/application/Application";
import { CardNotFoundError } from "../../src/application/Reviews";
import { inMemoryWorkspace } from "../../src/infrastructure/persistence/InMemoryWorkspace";
import { FakeClock } from "../infrastructure/clock/FakeClock";

it("keeps all six operations inside the caller's repository scope", async () => {
  const clock = new FakeClock("2026-03-01");
  const workspace = inMemoryWorkspace();
  const first = applicationFor(workspace, clock);
  const second = applicationFor(inMemoryWorkspace(), clock);
  const metric = first.getMetrics().find((item) => item.code === "TEST_COVERAGE")!;
  const card = await first.createCard({ module: "orders", metric: metric.code, threshold: 80 });
  const input = { cardId: card.id, measuredValue: 90 };

  expect((await first.startReviewSession()).cards).toEqual([card]);
  expect((await second.startReviewSession()).cards).toEqual([]);
  await expect(second.evaluateMeasurement(input)).rejects.toThrow(CardNotFoundError);
  expect(await second.getCards()).toEqual([]);

  const evaluation = await first.evaluateMeasurement(input);
  const result = await first.reviewCard(input);
  expect(result.evaluation).toEqual(evaluation);
  expect(await applicationFor(workspace, clock).getCards()).toEqual([result.card]);
  expect(result.card.level).toBe("LEVEL_2");
});
