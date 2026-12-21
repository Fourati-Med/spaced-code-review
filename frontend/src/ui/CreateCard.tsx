import { useState, type FormEvent } from "react";
import type { CardInput, Metric } from "../application/ReviewApi";
import { metricNames } from "./presentation";

interface Props {
  metrics: Metric[];
  create: (input: CardInput) => Promise<void>;
}

export function CreateCard({ metrics, create }: Props) {
  const [metric, setMetric] = useState(metrics[0]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const module = String(data.get("module")).trim();
    const threshold = Number(data.get("threshold"));
    if (!module || !metric || threshold <= 0) {
      setError("Indiquez un module, une métrique et un seuil supérieur à zéro.");
      return;
    }
    const tags = String(data.get("tags")).split(",").map((tag) => tag.trim()).filter(Boolean);
    setBusy(true);
    try {
      await create({ module, threshold, metric: metric.code, tags: [...new Set(tags)] });
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={submit}>
    <label>Module
      <input name="module" placeholder="src/commandes/Commande.ts" required />
    </label>
    <label>Métrique
      <select value={metric?.code} required
        onChange={(event) => setMetric(metrics.find((item) => item.code === event.target.value))}>
        {metrics.map((item) => <option key={item.code} value={item.code}>{metricNames[item.code]}</option>)}
      </select>
    </label>
    <label>Seuil {metric?.comparison === "AT_LEAST" ? "minimum" : "maximum"}
      {metric?.unit === "%" && " (%)"}
      <input name="threshold" type="number" step="any" min="0" placeholder="Ex. 80" required />
    </label>
    <label>Tags (facultatif)
      <input name="tags" placeholder="back, domaine" />
      <small>Séparez les tags par des virgules.</small>
    </label>
    {error && <p role="alert">{error}</p>}
    <button className="primary" disabled={busy || !metric}>Créer la fiche</button>
  </form>;
}
