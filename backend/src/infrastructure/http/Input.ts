function objectBody(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new RangeError("Expected a JSON object.");
  }
  return value as Record<string, unknown>;
}

export function cardInput(body: unknown) {
  const { module, metric, threshold, tags = [] } = objectBody(body);
  if (typeof module !== "string" || typeof metric !== "string" || typeof threshold !== "number") {
    throw new RangeError("Invalid card fields.");
  }
  if (!Array.isArray(tags) || !tags.every((tag) => typeof tag === "string")) {
    throw new RangeError("Expected an array of tags.");
  }
  return { module, metric, threshold, tags };
}

export function sessionDate(body: unknown) {
  const { date } = objectBody(body === undefined ? {} : body);
  if (date !== undefined && typeof date !== "string") {
    throw new RangeError("Invalid date.");
  }
  return date;
}

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

function measurementFields(cardId: string, measuredValue: unknown) {
  if (!uuid.test(cardId) || typeof measuredValue !== "number") {
    throw new RangeError("Invalid card identifier or measurement.");
  }
  return { cardId, measuredValue };
}

export function measurement(cardId: string, body: unknown) {
  return measurementFields(cardId, objectBody(body).measuredValue);
}

export function reviewInput(cardId: string, body: unknown) {
  const { measuredValue, forceConformity = false } = objectBody(body);
  const input = measurementFields(cardId, measuredValue);
  if (typeof forceConformity !== "boolean") {
    throw new RangeError("Expected a boolean waiver.");
  }
  const decision = forceConformity ? "FORCE_CONFORMITY" : "ACCEPT_EVALUATION";
  return { ...input, decision } as const;
}
