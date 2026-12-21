import { useEffect, useState } from "react";
import type { Card, CardInput, Metric, ReviewApi, ReviewInput, Session } from "./ReviewApi";

export interface SessionMemory {
  read(cards: Card[]): Session | null;
  save(session: Session): void;
}

interface Catalog {
  metrics: Metric[];
  cards: Card[];
}

export function useDashboard(api: ReviewApi, memory: SessionMemory) {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let current = true;
    setError("");
    Promise.all([api.getMetrics(), api.getCards()])
      .then(([metrics, cards]) => {
        if (!current) return;
        setCatalog({ metrics, cards });
        setSession(memory.read(cards));
      })
      .catch((cause: Error) => { if (current) setError(cause.message); });
    return () => { current = false; };
  }, [api, memory, revision]);

  async function createCard(input: CardInput) {
    const card = await api.createCard(input);
    setCatalog((data) => data && { ...data, cards: [card, ...data.cards] });
  }

  async function startSession() {
    const opened = await api.startReviewSession();
    setSession(opened);
    memory.save(opened);
  }

  async function reviewCard(id: string, input: ReviewInput) {
    const outcome = await api.reviewCard(id, input);
    // A successful PATCH confirms the review even when the optional date is absent.
    const card = session && !outcome.card.lastReviewDate
      ? { ...outcome.card, lastReviewDate: session.date }
      : outcome.card;
    setCatalog((data) => data && replaceCard(data, card));
    if (session) {
      const updated = replaceCard(session, card);
      setSession(updated);
      memory.save(updated);
    }
    return outcome;
  }

  return {
    catalog, session, error, createCard, startSession, reviewCard,
    retry: () => setRevision((value) => value + 1),
    pending: session?.cards.filter((card) => card.lastReviewDate !== session.date) ?? [],
    evaluateMeasure: api.evaluateMeasure,
    getCards: api.getCards,
  };
}

function replaceCard<T extends { cards: Card[] }>(data: T, card: Card): T {
  return { ...data, cards: data.cards.map((item) => item.id === card.id ? card : item) };
}

export type Dashboard = ReturnType<typeof useDashboard>;

export function useTagFilter(getCards: ReviewApi["getCards"], cards: Card[]) {
  const [tags, setTags] = useState<string[]>([]);
  const [matches, setMatches] = useState<Card[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!tags.length) return;
    let current = true;
    setLoading(true);
    setError("");
    getCards(tags)
      .then((result) => { if (current) setMatches(result); })
      .catch((cause: Error) => { if (current) setError(cause.message); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [tags, getCards]);

  function toggle(tag: string) {
    setTags((active) => active.includes(tag)
      ? active.filter((item) => item !== tag)
      : [...active, tag]);
  }

  return {
    tags, toggle, clear: () => setTags([]),
    cards: tags.length ? matches : cards,
    error: tags.length ? error : "",
    loading: tags.length > 0 && loading,
  };
}
