import type { SessionMemory } from "../application/useDashboard";

// Swagger has no GET for a session. Only remember the proposal, never the review result.
export function tabSession(apiUrl: string): SessionMemory {
  const key = "vigie:session:" + apiUrl;
  return {
    read(cards) {
      try {
        const saved = JSON.parse(sessionStorage.getItem(key) ?? "null");
        if (saved?.date !== new Date().toISOString().slice(0, 10)) return null;
        const byId = new Map(cards.map((card) => [card.id, card]));
        const proposed = saved.ids.map((id: string) => byId.get(id));
        if (proposed.includes(undefined)) return null;
        return { date: saved.date, cards: proposed };
      } catch {
        return null;
      }
    },
    save({ date, cards }) {
      try {
        sessionStorage.setItem(key, JSON.stringify({ date, ids: cards.map((card) => card.id) }));
      } catch {
        // Private browsing may disable storage. The active React session still works.
      }
    },
  };
}
