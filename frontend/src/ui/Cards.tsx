import { useState } from "react";
import { useTagFilter, type Dashboard } from "../application/useDashboard";
import type { Card, Level, Metric } from "../application/ReviewApi";
import { formatDate, levelLabel, metricNames, moduleParts, thresholdLabel } from "./presentation";
import { CreateCard } from "./CreateCard";
import { Dialog } from "./Dialog";
import { Measurement } from "./Measurement";

export function LevelBadge({ level }: { level: Level }) {
  return <span className="level">{levelLabel(level)}</span>;
}

export function CardHeading({ card }: { card: Card }) {
  const { name, path } = moduleParts(card.module);
  return <span className="row">
    <span className="module">
      <strong>{name}</strong>
      {path && <span>{path}</span>}
    </span>
    <LevelBadge level={card.level} />
  </span>;
}

export function Target({ card, metrics }: { card: Card; metrics: Metric[] }) {
  return <span className="row">
    <span>{metricNames[card.metric]}</span>
    <strong>{thresholdLabel(card, metrics)}</strong>
  </span>;
}

function Summary({ card, metrics, open }: { card: Card; metrics: Metric[]; open: () => void }) {
  return <button className="card panel" onClick={open}>
    <CardHeading card={card} />
    <Target card={card} metrics={metrics} />
    <span className="row muted">
      <span>{card.tags?.map((tag) => "#" + tag).join(" ")}</span>
      {card.lastReviewDate ? "Dernière revue le " + formatDate(card.lastReviewDate) : "Jamais revue"}
    </span>
  </button>;
}

interface LibraryProps {
  dashboard: Dashboard;
  cards: Card[];
  metrics: Metric[];
}

export function Library({ dashboard, cards, metrics }: LibraryProps) {
  const [dialog, setDialog] = useState<Card | "create" | null>(null);
  const [query, setQuery] = useState("");
  const filter = useTagFilter(dashboard.getCards, cards);
  const allTags = [...new Set(cards.flatMap((card) => card.tags ?? []))];
  const visible = filter.cards.filter((card) =>
    card.module.toLowerCase().includes(query.trim().toLowerCase()));

  function clear() {
    setQuery("");
    filter.clear();
  }

  return <section aria-labelledby="library-title">
    <div className="row">
      <h2 id="library-title">Mes fiches ({cards.length})</h2>
      <button onClick={() => setDialog("create")}>Nouvelle fiche</button>
    </div>
    <div className="row toolbar">
      <div className="actions" role="group" aria-label="Filtrer par tags">
        <button aria-pressed={!filter.tags.length} onClick={filter.clear}>Toutes</button>
        {allTags.map((tag) => <button key={tag} aria-pressed={filter.tags.includes(tag)}
          onClick={() => filter.toggle(tag)}>#{tag}</button>)}
      </div>
      <input type="search" aria-label="Rechercher un module" placeholder="Rechercher un module…"
          value={query} onChange={(event) => setQuery(event.target.value)} />
    </div>
    {filter.error ? <p role="alert">{filter.error}</p>
      : filter.loading ? <p role="status">Recherche en cours…</p>
      : visible.length ? <div className="cards">
          {visible.map((card) => <Summary key={card.id} card={card} metrics={metrics}
            open={() => setDialog(card)} />)}
        </div>
      : <div className="empty panel">
          <h3>{cards.length ? "Aucun module trouvé" : "Aucune fiche pour le moment"}</h3>
          {cards.length ? <button onClick={clear}>Effacer les filtres</button>
            : <p>Créez une fiche pour suivre la qualité d’un module.</p>}
        </div>}
    {dialog && <Dialog title={dialog === "create" ? "Nouvelle fiche" : "Détail de la fiche"}
      close={() => setDialog(null)}>
      {dialog === "create"
        ? <CreateCard metrics={metrics} create={async (input) => {
            await dashboard.createCard(input);
            clear();
            setDialog(null);
          }} />
        : <>
            <CardHeading card={dialog} />
            <Target card={dialog} metrics={metrics} />
            <p className="muted">Cette évaluation ne modifie pas la fiche. Pour enregistrer une revue, ouvrez la session du jour.</p>
            <Measurement card={dialog} evaluate={dashboard.evaluateMeasure} />
          </>}
    </Dialog>}
  </section>;
}
