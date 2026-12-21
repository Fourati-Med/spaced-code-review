// @vitest-environment jsdom
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Card, Evaluation, Metric, ReviewApi } from "../src/application/ReviewApi";
import { tabSession } from "../src/infrastructure/sessionMemory";
import { App } from "../src/ui/App";

beforeAll(() => {
  // jsdom does not implement the native modal lifecycle.
  HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
  HTMLDialogElement.prototype.close ??= function () { this.open = false; };
});

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.useRealTimers();
});

const coverage: Metric = {
  code: "TEST_COVERAGE", label: "Test coverage", comparison: "AT_LEAST", unit: "%",
};
const complexity: Metric = {
  code: "CYCLOMATIC_COMPLEXITY", label: "Complexity", comparison: "AT_MOST", unit: "",
};
const card: Card = {
  id: "1", metric: coverage.code, threshold: 80, module: "test.ts", level: "LEVEL_1", tags: ["back"],
};
const other: Card = { ...card, id: "2", module: "other.ts", tags: ["front"], metric: complexity.code };
const evaluation: Evaluation = {
  comparison: "AT_LEAST", threshold: 80, measuredValue: 64, deviationRate: 0.2, conformity: "MINOR_DEVIATION",
};
const date = "2026-03-01";

function setup(overrides: Partial<ReviewApi> = {}) {
  const api: ReviewApi = {
    getMetrics: async () => [coverage, complexity],
    getCards: async () => [card, other],
    startReviewSession: async () => ({ date, cards: [card] }),
    evaluateMeasure: vi.fn().mockResolvedValue(evaluation),
    createCard: vi.fn(),
    reviewCard: vi.fn(),
    ...overrides,
  };
  return { api, ...render(<App api={api} memory={tabSession("")} />) };
}

const click = async (name: string | RegExp) =>
  fireEvent.click(await screen.findByRole("button", { name }));

function change(label: string | RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

it("creates a card with trimmed tags and displays the returned threshold", async () => {
  const createCard = vi.fn<ReviewApi["createCard"]>(async (input) => ({ ...card, ...input }));
  setup({ getCards: async () => [], createCard });
  await screen.findByText("Aucune fiche pour le moment");
  await click("Nouvelle fiche");
  change("Module", " src/orders.ts ");
  change("Métrique", complexity.code);
  change(/Seuil maximum/, "0");
  await click("Créer la fiche");
  expect(createCard).not.toHaveBeenCalled();
  change(/Seuil maximum/, "10");
  change(/Tags/, " back, front, back, ");
  await click("Créer la fiche");
  await screen.findByText("orders.ts");
  expect(screen.getByText("≤ 10")).toBeTruthy();
  expect(createCard).toHaveBeenCalledWith({
    metric: complexity.code, module: "src/orders.ts", threshold: 10, tags: ["back", "front"],
  });
});

it("requests multiple tags from the API and clears a search with no match", async () => {
  const getCards = vi.fn<ReviewApi["getCards"]>().mockResolvedValueOnce([card, other])
    .mockResolvedValueOnce([card]).mockResolvedValue([card, other]);
  setup({ getCards });
  await click("#back");
  await waitFor(() => expect(screen.queryByText("other.ts")).toBeNull());
  await click("#front");
  await screen.findByText("other.ts");
  expect(getCards).toHaveBeenLastCalledWith(["back", "front"]);
  change("Rechercher un module", "absent");
  expect(screen.getByText("Aucun module trouvé")).toBeTruthy();
  await click("Effacer les filtres");
  expect(screen.getByText("other.ts")).toBeTruthy();
});

it("previews a measurement without enabling review outside a session", async () => {
  const { api } = setup();
  await click(/test.ts/);
  change("Valeur mesurée", "64");
  await click("Évaluer la mesure");
  await screen.findByText("Écart mineur");
  expect(api.evaluateMeasure).toHaveBeenCalledWith(card.id, 64);
  expect(screen.queryByRole("checkbox")).toBeNull();
  expect(api.reviewCard).not.toHaveBeenCalled();
  await click("Fermer");
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("invalidates old measurements and confirms a waiver with the updated level", async () => {
  const reviewCard = vi.fn<ReviewApi["reviewCard"]>().mockResolvedValue({
    card: { ...card, level: "LEVEL_2", lastReviewDate: date },
    evaluation, previousLevel: card.level, waived: true,
  });
  setup({ reviewCard });
  await click("Démarrer la session");
  await screen.findByLabelText("Valeur mesurée");
  change("Valeur mesurée", "64");
  await click("Évaluer la mesure");
  await screen.findByText(/Écart : 20/);
  fireEvent.click(screen.getByRole("checkbox"));
  change("Valeur mesurée", "60");
  expect(screen.queryByText("Confirmer la revue")).toBeNull();
  change("Valeur mesurée", "64");
  await click("Évaluer la mesure");
  const checkbox = await screen.findByRole<HTMLInputElement>("checkbox");
  expect(checkbox.checked).toBe(false);
  fireEvent.click(checkbox);
  await click("Confirmer la revue");
  await screen.findByText("Dérogation appliquée.");
  expect(reviewCard).toHaveBeenCalledWith("1", { measuredValue: 64, forceConformity: true });
  await click("Retour aux fiches");
  expect(screen.getByText("Niveau 2")).toBeTruthy();
});

it("uses the server verdict and proceeds to a second card", async () => {
  const result = { ...evaluation, measuredValue: 85, conformity: "CONFORM", deviationRate: 0 } as const;
  const reviewCard = vi.fn<ReviewApi["reviewCard"]>().mockResolvedValue({
    card: { ...card, level: "LEVEL_2", lastReviewDate: date },
    evaluation: result, previousLevel: card.level, waived: false,
  });
  setup({
    startReviewSession: async () => ({ date, cards: [card, other] }),
    evaluateMeasure: async () => result, reviewCard,
  });
  await click("Démarrer la session");
  await screen.findByLabelText("Valeur mesurée");
  change("Valeur mesurée", "85");
  await click("Évaluer la mesure");
  await screen.findByText("Conforme");
  expect(screen.queryByRole("checkbox")).toBeNull();
  await click("Confirmer la revue");
  await click(/Fiche suivante/);
  expect(reviewCard).toHaveBeenCalledWith("1", { measuredValue: 85, forceConformity: false });
  expect(screen.getByText("Complexité cyclomatique")).toBeTruthy();
});

it("keeps a confirmed card complete after reload when PATCH and GET omit lastReviewDate", async () => {
  const today = new Date().toISOString().slice(0, 10);
  const reviewCard = vi.fn<ReviewApi["reviewCard"]>().mockResolvedValue({
    card, evaluation, previousLevel: card.level, waived: false,
  });
  const view = setup({
    startReviewSession: async () => ({ date: today, cards: [card] }),
    reviewCard,
  });
  await click("Démarrer la session");
  await screen.findByLabelText("Valeur mesurée");
  change("Valeur mesurée", "64");
  await click("Évaluer la mesure");
  await click("Confirmer la revue");
  await screen.findByText("Session terminée");
  expect(screen.getByRole("progressbar").getAttribute("value")).toBe("1");

  view.unmount();
  setup({ reviewCard });
  await click("Voir la session");
  expect(screen.getByText("Session terminée")).toBeTruthy();
  expect(screen.queryByLabelText("Valeur mesurée")).toBeNull();
  expect(reviewCard).toHaveBeenCalledTimes(1);
});

it("shows an empty daily session", async () => {
  setup({ startReviewSession: async () => ({ date, cards: [] }) });
  await click("Session du jour");
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Démarrer la session" }));
  await screen.findByText("Aucune fiche à revoir aujourd’hui");
});

it("recovers a failed catalog request and reports session conflicts", async () => {
  setup({
    getCards: vi.fn().mockRejectedValueOnce(new Error("Hors ligne")).mockResolvedValue([card]),
    startReviewSession: async () => { throw new Error("Session déjà ouverte"); },
  });
  await screen.findByText("Hors ligne");
  await click("Réessayer");
  await click("Démarrer la session");
  await screen.findByText("Session déjà ouverte");
});

it("restores only today's proposal with fresh card data", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(date));
  const memory = tabSession("");
  memory.save({ date, cards: [card] });
  const reviewed: Card = { ...card, level: "LEVEL_2", lastReviewDate: date };
  expect(memory.read([reviewed, other])).toEqual({ date, cards: [reviewed] });
  expect(memory.read([other])).toBeNull();
  vi.setSystemTime(new Date("2026-03-02"));
  expect(memory.read([card])).toBeNull();
});

it("keeps a failed measurement editable and retries without losing the session", async () => {
  const evaluateMeasure = vi.fn().mockRejectedValueOnce(new Error("Service indisponible"))
    .mockResolvedValue(evaluation);
  setup({ evaluateMeasure });
  await click("Démarrer la session");
  await screen.findByLabelText("Valeur mesurée");
  change("Valeur mesurée", "64");
  await click("Évaluer la mesure");
  await screen.findByText("Service indisponible");
  await click("Évaluer la mesure");
  await screen.findByText("Écart mineur");
  expect(screen.queryByText("Service indisponible")).toBeNull();
  await click("Vigie");
  await click("Continuer");
  expect(screen.getByText("1", { exact: false, selector: "aside strong" })).toBeTruthy();
});

it("allows choosing another proposed card before confirmation", async () => {
  const { api } = setup({ startReviewSession: async () => ({ date, cards: [card, other] }) });
  await click("Démarrer la session");
  await click("other.ts");
  change("Valeur mesurée", "0");
  await click("Évaluer la mesure");
  await screen.findByText("Écart mineur");
  expect(api.evaluateMeasure).toHaveBeenCalledWith(other.id, 0);
});

it("displays the API error when saving fails and keeps the form open", async () => {
  setup({ createCard: async () => { throw new Error("Création impossible"); } });
  await click("Nouvelle fiche");
  change("Module", "orders");
  change(/Seuil minimum/, "80");
  await click("Créer la fiche");
  await screen.findByText("Création impossible");
  expect(screen.getByDisplayValue("orders")).toBeTruthy();
});
