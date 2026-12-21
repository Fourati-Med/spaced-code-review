import { readFileSync } from "node:fs";
import { once } from "node:events";
import { expect, it } from "vitest";
import { applicationFor } from "../../src/application/Application";
import { createHttpApp } from "../../src/infrastructure/http/HttpApp";
import { inMemoryWorkspace } from "../../src/infrastructure/persistence/InMemoryWorkspace";
import { FakeClock } from "../infrastructure/clock/FakeClock";

const [feature, scenario, ...steps] = readFileSync("tests/e2e/Progression.feature", "utf8")
  .split(/\r?\n/).map((line) => line.trim()).filter(Boolean);

it(feature + " — " + scenario, async () => {
  const clock = new FakeClock("2026-03-01");
  const server = createHttpApp(applicationFor(inMemoryWorkspace(), clock)).listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Missing HTTP port");
    await runScenario("http://127.0.0.1:" + address.port);
  } finally {
    server.close();
    await once(server, "close");
  }
});

async function runScenario(url: string) {
  async function send(method: string, path: string, body?: unknown) {
    const response = await fetch(url + path, {
      method,
      ...(body === undefined ? {} : {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    });
    expect(response.ok, method + " " + path).toBe(true);
    return response.json();
  }

  let id: string;
  let evaluation: { conformity: string };
  let reviewed: { id: string; level: string };
  let measure: { measuredValue: number };
  const actions: Record<string, () => Promise<void> | void> = {
    "Given une fiche de revue au niveau 1 avec un seuil de couverture de 80 %": async () => {
      const card = await send("POST", "/cards", {
        module: "orders", metric: "TEST_COVERAGE", threshold: 80,
      });
      expect(card.level).toBe("LEVEL_1");
      id = card.id;
    },
    "When une session de revue est déclenchée": async () => {
      const session = await send("POST", "/review-sessions");
      expect(session.date).toBe("2026-03-01");
      expect(session.cards).toEqual([expect.objectContaining({ id })]);
    },
    "And une mesure de 85 % est saisie": () => {
      measure = { measuredValue: 85 };
    },
    "And la mesure est évaluée": async () => {
      evaluation = await send("POST", "/cards/" + id + "/evaluation", measure);
      expect(evaluation).toMatchObject({ measuredValue: 85, threshold: 80, deviationRate: 0 });
    },
    "And la revue est confirmée": async () => {
      const result = await send("PATCH", "/cards/" + id + "/review", measure);
      expect(result.evaluation).toEqual(evaluation);
      expect(result.waived).toBe(false);
      reviewed = result.card;
    },
    "Then la mesure est conforme": () => {
      expect(evaluation.conformity).toBe("CONFORM");
    },
    "And la fiche passe au niveau 2": () => {
      expect(reviewed).toMatchObject({ id, level: "LEVEL_2", lastReviewDate: "2026-03-01" });
    },
    "And son nouveau niveau est accessible via GET /cards": async () => {
      expect(await send("GET", "/cards")).toEqual([reviewed]);
    },
  };

  expect(steps).toEqual(Object.keys(actions));
  for (const step of steps) await actions[step]!();
}
