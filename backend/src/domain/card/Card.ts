import type { Comparison, Metric } from "../metric/Metric";
import { nextLevel, type ActiveLevel, type Level } from "./Level";

export type { Level } from "./Level";

const MINOR_DEVIATION_LIMIT = 0.2;

export interface Evaluation {
  readonly measuredValue: number;
  readonly threshold: number;
  readonly comparison: Comparison;
  readonly deviationRate: number;
  readonly conformity: "CONFORM" | "MINOR_DEVIATION" | "MAJOR_DEVIATION";
}

interface Review {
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
      throw new Error("The module cannot be empty");
    }

    if (!Number.isFinite(threshold) || threshold <= 0) {
      throw new Error("The threshold must be strictly positive.");
    }
  }

  evaluate(measuredValue: number): Evaluation {
    if (!Number.isFinite(measuredValue) || measuredValue < 0) {
      throw new RangeError("The measurement must be finite and non-negative.");
    }

    const deviationRate = this.deviationRate(measuredValue);
    return Object.freeze({
      measuredValue,
      threshold: this.threshold,
      comparison: this.metric.comparison,
      deviationRate,
      conformity: Card.classify(deviationRate),
    });
  }

  private deviationRate(measuredValue: number): number {
    if (this.metric.isConform(measuredValue, this.threshold)) {
      return 0;
    }

    const rate = Math.abs(measuredValue - this.threshold) / this.threshold;
    // Normalize only roundoff at the limit, preserving precision elsewhere.
    return Math.abs(rate - MINOR_DEVIATION_LIMIT) <= Number.EPSILON / 2
      ? MINOR_DEVIATION_LIMIT
      : rate;
  }

  private static classify(deviationRate: number): Evaluation["conformity"] {
    if (deviationRate === 0) {
      return "CONFORM";
    }
    return deviationRate <= MINOR_DEVIATION_LIMIT
      ? "MINOR_DEVIATION"
      : "MAJOR_DEVIATION";
  }

  review({ measuredValue, reviewDate, decision }: Review): ReviewOutcome {
    const previousLevel = this.level;
    if (previousLevel === "STABILIZED") {
      throw new Error("A stabilized card cannot be reviewed.");
    }

    const evaluation = this.evaluate(measuredValue);
    // A waiver is applied only when it overrides a deviation.
    const waived =
      decision === "FORCE_CONFORMITY" && evaluation.conformity !== "CONFORM";
    const level = nextLevel(previousLevel, waived ? "CONFORM" : evaluation.conformity);
    const card = new Card({ ...this, level, lastReviewDate: reviewDate });
    return Object.freeze({ card, evaluation, previousLevel, waived });
  }

  isStabilized(): boolean {
    return this.level === "STABILIZED";
  }
}
