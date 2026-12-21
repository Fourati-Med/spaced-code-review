import { useState } from "react";
import type { Metric, ReviewOutcome, Session } from "../application/ReviewApi";
import type { Dashboard } from "../application/useDashboard";
import { CardHeading, LevelBadge, Target } from "./Cards";
import { Measurement, Verdict } from "./Measurement";
import { formatDate, moduleParts } from "./presentation";

interface Props {
  session: Session;
  metrics: Metric[];
  dashboard: Dashboard;
  back: () => void;
}

export function DailySession({ session, metrics, dashboard, back }: Props) {
  const [selected, setSelected] = useState<string>();
  const [outcome, setOutcome] = useState<ReviewOutcome>();
  const { pending } = dashboard;
  const current = pending.find((card) => card.id === selected) ?? pending[0];
  const count = session.cards.length;

  return <section>
    <div className="row heading">
      <h1>Session du jour</h1>
      <span>{formatDate(session.date, "full")}</span>
    </div>
    <div className="review-layout">
      <aside className="panel stack">
        <div className="row">
          <h2>Fiches de la session</h2>
          <strong>{count - pending.length} / {count}</strong>
        </div>
        {!!count && <progress aria-label="Progression" value={count - pending.length} max={count} />}
        {session.cards.map((card) => {
          const done = card.lastReviewDate === session.date;
          return <button key={card.id} disabled={done}
            aria-current={(outcome?.card.id ?? current?.id) === card.id}
            onClick={() => { setOutcome(undefined); setSelected(card.id); }}>
            {done && "Revue · "}
            <span>{moduleParts(card.module).name}</span>
          </button>;
        })}
      </aside>

      {outcome ? <div className="panel stack" role="status">
        <h2>{pending.length ? "Revue enregistrée" : "Session terminée"}</h2>
        <p>{outcome.card.module}</p>
        <div className="actions">
          <LevelBadge level={outcome.previousLevel} /> → <LevelBadge level={outcome.card.level} />
        </div>
        <Verdict result={outcome.evaluation} />
        {outcome.waived && <p>Dérogation appliquée.</p>}
        {pending.length ? <button className="primary" onClick={() => setOutcome(undefined)}>
          Fiche suivante
        </button> : <button className="primary" onClick={back}>Retour aux fiches</button>}
      </div> : current ? <div className="panel stack">
        <CardHeading card={current} />
        <Target card={current} metrics={metrics} />
        <Measurement key={current.id} card={current} evaluate={dashboard.evaluateMeasure}
          confirm={async (input) => {
            const result = await dashboard.reviewCard(current.id, input);
            setOutcome(result);
          }} />
      </div> : <div className="empty panel">
        <h2>{count ? "Session terminée" : "Aucune fiche à revoir aujourd’hui"}</h2>
        <p>Revenez demain pour la prochaine session.</p>
        <button onClick={back}>Retour aux fiches</button>
      </div>}
    </div>
  </section>;
}
