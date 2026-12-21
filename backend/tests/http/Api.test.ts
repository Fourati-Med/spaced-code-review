import { once } from "node:events";
import { readFileSync } from "node:fs";
import type { Server } from "node:http";
import Ajv from "ajv";
import addFormats from "ajv-formats";
import { parse } from "yaml";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { applicationFor } from "../../src/application/Application";
import { createHttpApp } from "../../src/infrastructure/http/HttpApp";
import { inMemoryWorkspace } from "../../src/infrastructure/persistence/InMemoryWorkspace";
import { FakeClock } from "../infrastructure/clock/FakeClock";

const contract = parse(readFileSync("../Swagger.yaml", "utf8"));
// OpenAPI 3.0 uses a boolean exclusiveMinimum; JSON Schema uses the bound.
const threshold = contract.components.schemas.CardUserData.properties.threshold;
threshold.exclusiveMinimum = threshold.minimum;
const ajv = addFormats(new Ajv({ strict: false }));
const today = "2026-03-01";
const input = { module: "orders", metric: "TEST_COVERAGE", threshold: 80 };
let app: ReturnType<typeof applicationFor>;
let server: Server;
let url: string;

beforeEach(async () => {
  app = applicationFor(inMemoryWorkspace(), new FakeClock(today));
  server = createHttpApp(app).listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Missing port");
  url = "http://127.0.0.1:" + address.port;
});

afterEach(async () => {
  server.close();
  await once(server, "close");
});

async function request(method: string, path: string, status: number, body?: unknown) {
  const response = await fetch(url + path, {
    method,
    headers: { "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  expect(response.status).toBe(status);
  const route = path.split("?")[0]!.replace(/^\/cards\/[^/]+\//, "/cards/{cardId}/");
  const spec = contract.paths[route][method.toLowerCase()].responses[status];
  if (spec && !spec.content) {
    expect(await response.text()).toBe("");
    return;
  }
  const schema = spec?.content["application/json"].schema ?? contract.components.schemas.Error;
  const validate = ajv.compile({ components: contract.components, ...schema });
  const result = await response.json();
  expect(validate(result), ajv.errorsText(validate.errors)).toBe(true);
  if (status >= 400) expect(result).toEqual({ message: expect.any(String) });
  return result;
}

it("lists all metric definitions", async () => {
  const metrics = await request("GET", "/metrics", 200);
  expect(metrics).toHaveLength(5);
  expect(metrics.map((metric: { code: string }) => metric.code)).toEqual(
    contract.components.schemas.MetricCode.enum,
  );
});

it("serializes metric codes and filters by repeated tags without duplicates", async () => {
  const first = await request("POST", "/cards", 201, { ...input, tags: ["back", "domain"] });
  expect(first).toEqual({
    ...input, id: expect.any(String), tags: ["back", "domain"],
    level: "LEVEL_1", lastReviewDate: null,
  });
  const second = await request("POST", "/cards", 201, { ...input, tags: ["domain"] });
  await request("POST", "/cards", 201, input);
  expect(await request("GET", "/cards", 200)).toHaveLength(3);
  expect(await request("GET", "/cards?tags=back", 200)).toEqual([first]);
  expect(await request("GET", "/cards?tags=back&tags=domain", 200)).toEqual([first, second]);
});

it.each([
  { module: " " }, { module: 5 }, { metric: "UNKNOWN" }, { metric: null },
  { threshold: 0 }, { threshold: "80" }, { tags: "back" }, { tags: [1] },
])("rejects invalid card data %o", async (invalid) => {
  await request("POST", "/cards", 400, { ...input, ...invalid });
});

it("rejects missing data and malformed JSON safely", async () => {
  await request("POST", "/cards", 400);
  await request("POST", "/cards", 400, {});
  const response = await fetch(url + "/cards", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: "{",
  });
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ message: "Invalid request." });
});

const sessions = "/review-sessions";
const unknown = "/cards/11111111-1111-4111-8111-111111111111";

it("starts today's session without a body and rejects duplicate starts", async () => {
  const card = await request("POST", "/cards", 201, input);
  expect(await request("POST", sessions, 201)).toEqual({ date: today, cards: [card] });
  await request("POST", sessions, 409, {});
});

it("supports explicit dates and an empty object", async () => {
  const date = "2024-02-29";
  expect(await request("POST", sessions, 201, { date })).toEqual({ date, cards: [] });
  expect(await request("POST", sessions, 201, {})).toEqual({ date: today, cards: [] });
});

it.each(["2025-02-29", "03/01/2026", 123, null])("rejects date %s", async (date) => {
  await request("POST", sessions, 400, { date });
});

it("returns empty 404s for unknown UUIDs", async () => {
  const body = { measuredValue: 1 };
  await request("POST", unknown + "/evaluation", 404, body);
  await request("PATCH", unknown + "/review", 404, body);
  await request("POST", "/cards/bad/evaluation", 400, body);
  await request("PATCH", "/cards/bad/review", 400, body);
});

it("rejects missing and invalid measurements and non-boolean waivers", async () => {
  const card = await request("POST", "/cards", 201, input);
  const path = "/cards/" + card.id;
  await request("POST", sessions, 201);
  for (const body of [{}, { measuredValue: -1 }, { measuredValue: "90" }]) {
    await request("POST", path + "/evaluation", 400, body);
    await request("PATCH", path + "/review", 400, body);
  }
  await request("PATCH", path + "/review", 400, { measuredValue: 90, forceConformity: "true" });
  expect(await request("GET", "/cards", 200)).toEqual([card]);
});

it("rejects reviews without today's session and outside its proposals", async () => {
  const card = await request("POST", "/cards", 201, input);
  const body = { measuredValue: 90 };
  await request("PATCH", "/cards/" + card.id + "/review", 400, body);
  await request("POST", sessions, 201);
  const late = await request("POST", "/cards", 201, input);
  await request("PATCH", "/cards/" + late.id + "/review", 400, body);
});

it.each([
  [90, "CONFORM", 0, false, "LEVEL_2"],
  [64, "MINOR_DEVIATION", 0.2, false, "LEVEL_1"],
  [0, "MAJOR_DEVIATION", 1, false, "LEVEL_1"],
  [40, "MAJOR_DEVIATION", 0.5, true, "LEVEL_2"],
] as const)("evaluates and registers %d as %s", async (measuredValue, conformity, deviationRate, waived, level) => {
  const card = await request("POST", "/cards", 201, input);
  const path = "/cards/" + card.id;
  const evaluation = { measuredValue, threshold: 80, comparison: "AT_LEAST", deviationRate, conformity };
  expect(await request("POST", path + "/evaluation", 200, { measuredValue })).toEqual(evaluation);
  expect(await request("GET", "/cards", 200)).toEqual([card]);
  await request("POST", sessions, 201);
  const body = waived ? { measuredValue, forceConformity: true } : { measuredValue };
  expect(await request("PATCH", path + "/review", 200, body)).toEqual({
    card: { ...card, level, lastReviewDate: today },
    previousLevel: "LEVEL_1", waived, evaluation,
  });
  await request("PATCH", path + "/review", 400, body);
});

it("supports a cross-origin frontend and JSON PATCH preflight", async () => {
  const origin = "http://localhost:5173";
  const preflight = await fetch(url + unknown + "/review", {
    method: "OPTIONS",
    headers: {
      Origin: origin,
      "Access-Control-Request-Method": "PATCH",
      "Access-Control-Request-Headers": "content-type",
    },
  });
  expect(preflight.status).toBe(204);
  expect(preflight.headers.get("access-control-allow-origin")).toBe("*");
  expect(preflight.headers.get("access-control-allow-methods")).toContain("PATCH");
  expect(preflight.headers.get("access-control-allow-headers")).toMatch(/content-type/i);
  const response = await fetch(url + "/metrics", { headers: { Origin: origin } });
  expect(response.headers.get("access-control-allow-origin")).toBe("*");
});

it("does not mistake a non-JSON session payload for an omitted body", async () => {
  const response = await fetch(url + sessions, { method: "POST", body: "bad" });
  expect(response.status).toBe(400);
  await request("POST", sessions, 201);
});

it("keeps unexpected failures private", async () => {
  vi.spyOn(app, "getMetrics").mockImplementationOnce(() => {
    throw new Error("private details");
  });
  const response = await fetch(url + "/metrics");
  expect(response.status).toBe(500);
  expect(await response.json()).toEqual({ message: "Internal server error." });
});

it("rejects arrays and absent JSON objects on required-body routes", async () => {
  await request("POST", "/cards", 400, []);
  const response = await fetch(url + "/cards", { method: "POST" });
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ message: "Invalid request." });
});

it("accepts a session request without a Content-Type or payload", async () => {
  const response = await fetch(url + sessions, { method: "POST" });
  expect(response.status).toBe(201);
  expect(await response.json()).toEqual({ date: today, cards: [] });
});
