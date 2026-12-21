import { driftGauge, type DriftGauge } from "./DriftGauge";
import type { Comparison, Metric } from "../metric/Metric";
import { nextLevel, reviewIntervalDays, type ActiveLevel, type Level } from "./Level";

export type { Level } from "./Level";

export interface Evaluation extends DriftGauge {
  readonly measuredValue: number;
  readonly threshold: number;
  readonly comparison: Comparison;
}

export interface Review {
  readonly measuredValue: number;
  readonly reviewDate: string;
  readonly decision?: "ACCEPT_EVALUATION" | "FORCE_CONFORMITY";
}

export interface ReviewOutcome {
  readonly card: Card;
  readonly evaluation: Evaluation;
  readonly previousLevel: ActiveLevel;
  readonly waived: boolean;
}

interface CreateCardProps {
  id: string;
  module: string;
  metric: Metric;
  threshold: number;
  tags?: readonly string[];
}

export interface CardProps extends CreateCardProps {
  tags: readonly string[];
  level: Level;
  lastReviewDate: string | null;
}

export class Card {
  readonly id: string;
  readonly module: string;
  readonly metric: Metric;
  readonly threshold: number;
  readonly tags: readonly string[];
  readonly level: Level;
  readonly lastReviewDate: string | null;

  private constructor(props: CardProps) {
    Card.validate(props);

    this.id = props.id;
    this.module = props.module;
    this.metric = props.metric;
    this.threshold = props.threshold;
    this.tags = Object.freeze([...props.tags]);
    this.level = props.level;
    this.lastReviewDate = props.lastReviewDate;
    Object.freeze(this);
  }

  static create(props: CreateCardProps): Card {
    return new Card({
      ...props,
      tags: props.tags ?? [],
      level: "LEVEL_1",
      lastReviewDate: null,
    });
  }

  static restore(props: CardProps): Card {
    return new Card(props);
  }

  private static validate({ module, threshold }: CardProps): void {
    if (module.trim() === "") {
      throw new RangeError("The module cannot be empty");
    }

    if (!Number.isFinite(threshold) || threshold <= 0) {
      throw new RangeError("The threshold must be strictly positive.");
    }
  }

  evaluate(measuredValue: number): Evaluation {
    if (!Number.isFinite(measuredValue) || measuredValue < 0) {
      throw new RangeError("The measurement must be finite and non-negative.");
    }

    const { metric, threshold } = this;
    const drift: DriftGauge = metric.isConform(measuredValue, threshold)
      ? { deviationRate: 0, conformity: "CONFORM" }
      : driftGauge(measuredValue, threshold);

    return Object.freeze({ measuredValue, threshold, comparison: metric.comparison, ...drift });
  }

  review({ measuredValue, reviewDate, decision }: Review): ReviewOutcome {
    const previousLevel = this.level;
    if (previousLevel === "STABILIZED") {
      throw new RangeError("A stabilized card cannot be reviewed.");
    }

    const evaluation = this.evaluate(measuredValue);
    // A waiver is applied only when it overrides a deviation.
    const waived =
      decision === "FORCE_CONFORMITY" && evaluation.conformity !== "CONFORM";
    const level = nextLevel(previousLevel, waived ? "CONFORM" : evaluation.conformity);
    const card = new Card({ ...this, level, lastReviewDate: reviewDate });
    return Object.freeze({ card, evaluation, previousLevel, waived });
  }

  isDueOn(date: string): boolean {
    const interval = reviewIntervalDays[this.level];
    if (interval === null) {
      return false;
    }
    // A new card is eligible for its first session immediately.
    if (this.lastReviewDate === null) {
      return true;
    }

    const due = new Date(this.lastReviewDate);
    due.setUTCDate(due.getUTCDate() + interval);
    return Date.parse(date) >= due.getTime();
  }

  isStabilized(): boolean {
    return this.level === "STABILIZED";
  }
}
