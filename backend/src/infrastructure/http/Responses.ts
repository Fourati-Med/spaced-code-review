import type { Card, Evaluation, ReviewOutcome } from "../../domain/card/Card";

export function cardResponse(card: Card) {
  const { id, module, metric, threshold, tags, level, lastReviewDate } = card;
  return { id, module, metric: metric.code, threshold, tags, level, lastReviewDate };
}

export function evaluationResponse(result: Evaluation) {
  const { measuredValue, threshold, comparison, deviationRate, conformity } = result;
  return { measuredValue, threshold, comparison, deviationRate, conformity };
}

export function reviewResponse({ card, evaluation, previousLevel, waived }: ReviewOutcome) {
  return {
    card: cardResponse(card),
    evaluation: evaluationResponse(evaluation),
    previousLevel,
    waived,
  };
}
