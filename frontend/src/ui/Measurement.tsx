import { useState, type FormEvent } from "react";
import type { Card, Evaluation, ReviewApi, ReviewInput } from "../application/ReviewApi";
import { percent } from "./presentation";

const labels = {
  CONFORM: "Conforme",
  MINOR_DEVIATION: "Écart mineur",
  MAJOR_DEVIATION: "Écart majeur",
};

export function Verdict({ result }: { result: Evaluation }) {
  return <div role="status" className={"verdict " + result.conformity}>
    <strong>{labels[result.conformity]}</strong>
    <span>Écart : {percent.format(result.deviationRate)}</span>
  </div>;
}

interface Props {
  card: Card;
  evaluate: ReviewApi["evaluateMeasure"];
  confirm?: (input: ReviewInput) => Promise<void>;
}

export function Measurement({ card, evaluate, confirm }: Props) {
  const [value, setValue] = useState("");
  const [result, setResult] = useState<Evaluation>();
  const [waive, setWaive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function changeValue(next: string) {
    setValue(next);
    setResult(undefined);
    setWaive(false);
    setError("");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (result && confirm) {
        await confirm({ measuredValue: result.measuredValue, forceConformity: waive });
      } else {
        setResult(await evaluate(card.id, Number(value)));
      }
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={submit}>
    <label>Valeur mesurée
      <input type="number" step="any" min="0" required placeholder="Saisir une valeur"
        value={value} onChange={(event) => changeValue(event.target.value)} disabled={busy} />
    </label>
    {result && <Verdict result={result} />}
    {confirm && result && result.conformity !== "CONFORM" &&
      <label className="actions">
        <input type="checkbox" checked={waive} disabled={busy}
          onChange={(event) => setWaive(event.target.checked)} />
        <span>Forcer la conformité (dérogation)
          <small>La fiche progresse, la mesure et l’écart réels sont conservés.</small>
        </span>
      </label>}
    {error && <p role="alert">{error}</p>}
    <button className="primary" disabled={busy}>
      {confirm && result ? "Confirmer la revue" : "Évaluer la mesure"}
    </button>
  </form>;
}
