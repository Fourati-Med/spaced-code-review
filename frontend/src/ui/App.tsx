import { useState } from "react";
import type { ReviewApi } from "../application/ReviewApi";
import { useDashboard, type SessionMemory } from "../application/useDashboard";
import { Library } from "./Cards";
import { DailySession } from "./Session";
import { Dialog } from "./Dialog";
import { formatDate } from "./presentation";

interface Props {
  api: ReviewApi;
  memory: SessionMemory;
}

export function App({ api, memory }: Props) {
  const dashboard = useDashboard(api, memory);
  const { catalog, session, error, retry } = dashboard;
  const [reviewing, setReviewing] = useState(false);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [startError, setStartError] = useState("");

  async function openSession() {
    setStartError("");
    setBusy(true);
    try {
      if (!session) await dashboard.startSession();
      setPreview(false);
      setReviewing(true);
    } catch (cause) {
      setStartError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function home() {
    setReviewing(false);
  }

  return <>
    <Header reviewing={reviewing} disabled={busy || !catalog} home={home}
      open={() => session ? setReviewing(true) : setPreview(true)} />
    <main className="wrap">
      {error ? <div className="panel empty">
        <p role="alert">{error}</p>
        <button onClick={retry}>Réessayer</button>
      </div> : !catalog ? <p role="status">Chargement des fiches…</p>
        : reviewing && session ? <DailySession session={session} metrics={catalog.metrics} dashboard={dashboard} back={home} />
        : <>
          <div className="row heading">
            <div>
              <h1>Tableau de bord</h1>
              <p>{formatDate(new Date().toISOString(), "full")}</p>
              {session && <p>{dashboard.pending.length === 0 ? "Session terminée" : `Fiches à revoir : ${dashboard.pending.length}`}</p>}
            </div>
            <button className="primary" disabled={busy} onClick={openSession}>
              {!session ? "Démarrer la session" : dashboard.pending.length ? "Continuer" : "Voir la session"}
            </button>
          </div>
          {!preview && startError && <p role="alert">{startError}</p>}
          <Library dashboard={dashboard} cards={catalog.cards} metrics={catalog.metrics} />
        </>}
    </main>
    {preview && <Dialog title="Session du jour" close={() => setPreview(false)}>
      <div className="stack">
        <p>Vérifiez que vos fiches sont prêtes. Vous pouvez lancer une seule session par jour. Les fiches ajoutées après son ouverture attendront la prochaine session.</p>
        <button className="primary" disabled={busy} onClick={openSession}>Démarrer la session</button>
        {startError && <p role="alert">{startError}</p>}
      </div>
    </Dialog>}
  </>;
}

function Header({ reviewing, disabled, home, open }: {
  reviewing: boolean;
  disabled: boolean;
  home: () => void;
  open: () => void;
}) {
  const [help, setHelp] = useState(false);
  return <>
    <header>
      <nav className="wrap" aria-label="Navigation">
        <button className="brand" onClick={home}>Vigie</button>
        <button aria-current={!reviewing} onClick={home}>Tableau de bord</button>
        <button aria-current={reviewing} disabled={disabled} onClick={open}>Session du jour</button>
        <button onClick={() => setHelp(true)}>Guide de revue</button>
      </nav>
    </header>
    {help && <Dialog title="Comment fonctionne Vigie ?" close={() => setHelp(false)}>
      <div className="stack">
        <h3>1. Préparez vos fiches</h3>
        <p>Choisissez un module, une métrique et un seuil. Cliquez sur une fiche pour tester une mesure sans l’enregistrer.</p>
        <h3>2. Lancez votre session</h3>
        <p>Une seule session est disponible par jour UTC. Créez vos fiches avant de la démarrer et gardez cet onglet ouvert.</p>
        <h3>3. Confirmez chaque revue</h3>
        <p>Évaluez la mesure, puis confirmez. La dérogation permet de faire progresser la fiche tout en conservant l’écart constaté.</p>
      </div>
    </Dialog>}
  </>;
}
