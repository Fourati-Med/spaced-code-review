export type MetricCode = "TEST_COVERAGE" | "CYCLOMATIC_COMPLEXITY" | "FUNCTION_LENGTH"
  | "PARAMETER_COUNT" | "DUPLICATION_RATE";

export interface Metric {
  code: MetricCode;
  label: string;
  comparison: "AT_LEAST" | "AT_MOST";
  unit: string;
}

export type Level = `LEVEL_${1 | 2 | 3 | 4 | 5 | 6}` | "STABILIZED";

export interface CardInput {
  module: string;
  metric: MetricCode;
  threshold: number;
  tags?: string[];
}

export interface Card extends CardInput {
  id: string;
  level: Level;
  lastReviewDate?: string | null;
}

export interface Session {
  date: string;
  cards: Card[];
}

export interface Evaluation {
  measuredValue: number;
  threshold: number;
  comparison: Metric["comparison"];
  deviationRate: number;
  conformity: "CONFORM" | "MINOR_DEVIATION" | "MAJOR_DEVIATION";
}

export interface ReviewOutcome {
  card: Card;
  evaluation: Evaluation;
  previousLevel: Level;
  waived: boolean;
}

export interface ReviewInput {
  measuredValue: number;
  forceConformity?: boolean;
}

export interface ReviewApi {
  getMetrics(): Promise<Metric[]>;
  getCards(tags?: string[]): Promise<Card[]>;
  createCard(input: CardInput): Promise<Card>;
  startReviewSession(date?: string): Promise<Session>;
  evaluateMeasure(id: string, measuredValue: number): Promise<Evaluation>;
  reviewCard(id: string, input: ReviewInput): Promise<ReviewOutcome>;
}
