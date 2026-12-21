import type { SessionMemory } from "../application/useDashboard";

// Swagger has no GET for a session. Keep only the day and IDs, never scores or levels.
export function tabSession(apiUrl: string): SessionMemory {
  const key = "vigie:session:" + apiUrl;
  return {
    read(cards) {
      try {
        const saved = JSON.parse(sessionStorage.getItem(key) ?? "null");
        if (saved?.date !== new Date().toISOString().slice(0, 10)) return null;
        const byId = new Map(cards.map((card) => [card.id, card]));
        const confirmed = new Set<string>(saved.confirmed ?? []);
        const proposed = saved.ids.map((id: string) => {
          const card = byId.get(id);
          return card && !card.lastReviewDate && confirmed.has(id)
            ? { ...card, lastReviewDate: saved.date }
            : card;
        });
        if (proposed.includes(undefined)) return null;
        return { date: saved.date, cards: proposed };
      } catch {
        return null;
      }
    },
    save({ date, cards }) {
      try {
        const ids = cards.map((card) => card.id);
        const confirmed = cards.filter((card) => card.lastReviewDate === date).map((card) => card.id);
        sessionStorage.setItem(key, JSON.stringify({ date, ids, confirmed }));
      } catch {
        // Private browsing may disable storage. The active React session still works.
      }
    },
  };
}
