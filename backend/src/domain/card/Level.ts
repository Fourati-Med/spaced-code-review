import type { Evaluation } from "./Card";

export type Level =
  | "LEVEL_1"
  | "LEVEL_2"
  | "LEVEL_3"
  | "LEVEL_4"
  | "LEVEL_5"
  | "LEVEL_6"
  | "STABILIZED";

export type ActiveLevel = Exclude<Level, "STABILIZED">;

const transitions = {
  LEVEL_1: { advance: "LEVEL_2", decrease: "LEVEL_1" },
  LEVEL_2: { advance: "LEVEL_3", decrease: "LEVEL_1" },
  LEVEL_3: { advance: "LEVEL_4", decrease: "LEVEL_2" },
  LEVEL_4: { advance: "LEVEL_5", decrease: "LEVEL_3" },
  LEVEL_5: { advance: "LEVEL_6", decrease: "LEVEL_4" },
  LEVEL_6: { advance: "STABILIZED", decrease: "LEVEL_5" },
} as const satisfies Record<ActiveLevel, { advance: Level; decrease: ActiveLevel }>;

export function nextLevel(
  level: ActiveLevel,
  conformity: Evaluation["conformity"],
): Level {
  switch (conformity) {
    case "CONFORM":
      return transitions[level].advance;
    case "MINOR_DEVIATION":
      return transitions[level].decrease;
    case "MAJOR_DEVIATION":
      return "LEVEL_1";
  }
}
