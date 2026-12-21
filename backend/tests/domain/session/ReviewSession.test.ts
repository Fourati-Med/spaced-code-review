import { describe, expect, it } from "vitest";
import { Card, type Level } from "../../../src/domain/card/Card";
import { MetricCatalog } from "../../../src/domain/metric/MetricCatalog";
import { ReviewSession } from "../../../src/domain/session/ReviewSession";

const date = "2026-03-10";
const card = (id: string, level: Level = "LEVEL_1") =>
  Card.restore({
    id,
    level,
    module: "src/a.ts",
    metric: MetricCatalog.findByCode("TEST_COVERAGE")!,
    threshold: 80,
    tags: [],
    lastReviewDate: level === "LEVEL_1" ? null : "2026-03-08",
  });

describe("Vigie", () => {
  describe("ReviewSession", () => {
    it("allows an empty session", () => {
      const session = ReviewSession.start({ date, cards: [] });
      expect(session.date).toBe(date);
      expect(session.proposedCardIds).toEqual([]);
      expect(session.unreviewedCardIds).toEqual([]);
    });

    it("combines due, new and outstanding cards exactly once", () => {
      const previous = ReviewSession.start({
        date: "2026-03-08",
        cards: ["pending", "done", "stabilized", "due"].map((id) => card(id)),
      }).recordReview("done");

      const session = ReviewSession.start({
        date,
        previous,
        cards: [
          card("new"),
          card("due", "LEVEL_2"),
          card("pending", "LEVEL_5"),
          card("done", "LEVEL_5"),
          card("later", "LEVEL_6"),
          card("stabilized", "STABILIZED"),
          card("new"),
        ],
      });

      expect(session.proposedCardIds).toEqual(["new", "due", "pending"]);
      expect(session.contains("pending")).toBe(true);
      expect(session.contains("done")).toBe(false);
    });

    it("records only explicit reviews and leaves earlier snapshots intact", () => {
      const first = card("a");
      const session = ReviewSession.start({ date, cards: [first, card("b")] });

      first.evaluate(90);
      expect(session.reviewedCardIds).toEqual([]);
      const updated = session.recordReview("a");

      expect(updated.date).toBe(date);
      expect(updated.contains("a")).toBe(true);
      expect(updated.reviewedCardIds).toEqual(["a"]);
      expect(updated.unreviewedCardIds).toEqual(["b"]);
      expect(session.unreviewedCardIds).toEqual(["a", "b"]);
      expect(updated.recordReview("b").unreviewedCardIds).toEqual([]);
    });

    it("protects the collections from external changes", () => {
      const session = ReviewSession.start({ date, cards: [card("a")] });
      expect(Object.isFrozen(session.proposedCardIds)).toBe(true);
      expect(Object.isFrozen(session.reviewedCardIds)).toBe(true);
      expect(Object.isFrozen(session.unreviewedCardIds)).toBe(true);
    });

    it("rejects a card outside the session", () => {
      const session = ReviewSession.start({ date, cards: [] });
      expect(() => session.recordReview("a")).toThrow("not proposed");
    });

    it("rejects repeated submissions", () => {
      const session = ReviewSession.start({ date, cards: [card("a")] });
      const updated = session.recordReview("a");
      expect(() => updated.recordReview("a")).toThrow("already reviewed");
    });
  });
});
