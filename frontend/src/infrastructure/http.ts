import type { ReviewApi } from "../application/ReviewApi";

function responseError(status: number, method: string) {
  switch (status) {
    case 400:
      return new Error(method === "PATCH"
        ? "Revue refusée. Vérifiez la mesure et la session du jour, puis actualisez les fiches."
        : "Saisie invalide. Vérifiez les champs et réessayez.");
    case 404:
      return new Error("Fiche introuvable. Actualisez la page.");
    case 409:
      return new Error("La session du jour a déjà été ouverte. Revenez dans l’onglet d’origine ou réessayez demain.");
    default:
      return new Error("Le serveur ne peut pas traiter la demande. Réessayez plus tard.");
  }
}

export function createReviewApi(baseUrl = "", send = fetch): ReviewApi {
  const base = baseUrl.replace(/\/$/, "");

  async function request<T>(path: string, method = "GET", data?: unknown): Promise<T> {
    const init: RequestInit = { method };
    if (data !== undefined) {
      init.headers = { "Content-Type": "application/json" };
      init.body = JSON.stringify(data);
    }
    const response = await send(base + path, init).catch(() => {
      throw new Error("Impossible de joindre l’API. Vérifiez votre connexion.");
    });
    if (!response.ok) throw responseError(response.status, method);
    return response.json();
  }

  return {
    getMetrics: () => request("/metrics"),
    getCards(tags = []) {
      const query = new URLSearchParams();
      for (const tag of tags) query.append("tags", tag);
      return request("/cards" + (tags.length ? "?" + query : ""));
    },
    createCard: (input) => request("/cards", "POST", input),
    startReviewSession: (date) => request("/review-sessions", "POST", date ? { date } : undefined),
    evaluateMeasure: (id, measuredValue) =>
      request(`/cards/${id}/evaluation`, "POST", { measuredValue }),
    reviewCard: (id, input) => request(`/cards/${id}/review`, "PATCH", input),
  };
}
