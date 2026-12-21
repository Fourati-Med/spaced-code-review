import { expect, it, vi } from "vitest";
import { createReviewApi } from "../src/infrastructure/http";

it("encodes repeated tags and sends only the Swagger fields on writes", async () => {
  const send = vi.fn<typeof fetch>().mockImplementation(async () => Response.json({}));
  const api = createReviewApi("https://exemple.fr/", send);
  const card = { module: "test.ts", metric: "TEST_COVERAGE", threshold: 80 } as const;
  await api.getMetrics();
  await api.getCards(["a & b", "front"]);
  await api.createCard(card);
  await api.startReviewSession();
  await api.startReviewSession("2026-03-01");
  await api.evaluateMeasure("abc", 0);
  await api.reviewCard("abc", { measuredValue: 0, forceConformity: true });

  expect(send.mock.calls.map(([url, init]) => [url, init?.method, init?.body])).toEqual([
    ["https://exemple.fr/metrics", "GET", undefined],
    ["https://exemple.fr/cards?tags=a+%26+b&tags=front", "GET", undefined],
    ["https://exemple.fr/cards", "POST", JSON.stringify(card)],
    ["https://exemple.fr/review-sessions", "POST", undefined],
    ["https://exemple.fr/review-sessions", "POST", '{"date":"2026-03-01"}'],
    ["https://exemple.fr/cards/abc/evaluation", "POST", '{"measuredValue":0}'],
    ["https://exemple.fr/cards/abc/review", "PATCH", '{"measuredValue":0,"forceConformity":true}'],
  ]);
});

it.each([
  [400, "invalide"], [404, "introuvable"], [409, "déjà"], [500, "serveur"],
] as const)("translates HTTP %s, including empty responses", async (status, message) => {
  const api = createReviewApi("", async () => new Response(null, { status }));
  await expect(api.getCards()).rejects.toThrow(message);
});

it("reports a network failure in French", async () => {
  const api = createReviewApi("", async () => { throw new TypeError("fetch failed"); });
  await expect(api.getCards()).rejects.toThrow("connexion");
});
