import { Metric } from "../metric/Metric";
export type Level =
  | "LEVEL_1"
  | "LEVEL_2"
  | "LEVEL_3"
  | "LEVEL_4"
  | "LEVEL_5"
  | "LEVEL_6"
  | "STABILIZED";


export interface CardProps {
  id: string;
  module: string;
  metric: Metric;
  threshold: number;
  tags: string[];
  level: Level;
  lastReviewDate: string | null; 
}

export class Card {
  private constructor(
    public readonly id: string,
    public readonly module: string,
    public readonly metric: Metric,
    public readonly threshold: number,
    public readonly tags: readonly string[],
    public readonly level: Level,
    public readonly lastReviewDate: string | null,
  ) {}

  //first time:level 1
  static create(
    id: string,
    module: string,
    metric: Metric,
    threshold: number,
    tags: string[] = [],
  ): Card {
    if (module.trim() === "") {
      throw new Error("The module cannot be empty");
    }
    if (threshold <= 0) {
      throw new Error("The threshold must be strictly positive.");
    }
    return new Card(id, module, metric, threshold, [...tags], "LEVEL_1", null);
  }

  isStabilized(): boolean {
    return this.level === "STABILIZED";
  }

  //it's used to check the stabilized level in the test
    static restore(props: CardProps): Card {
    return new Card(
      props.id,
      props.module,
      props.metric,
      props.threshold,
      [...props.tags],
      props.level,
      props.lastReviewDate,
    );
  }
}
