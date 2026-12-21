"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { EngineId, PlayerProps } from "./types";
import type { QuizContent } from "./quiz/config";

type Entry = {
  Player: ComponentType<PlayerProps>;
  stages: (content: unknown) => number;
  /** Keep one instance across stages instead of remounting (for 3D worlds). */
  keep?: boolean;
};

/** Each engine knows its own content type; the shell only passes it through. */
function engine<C>(load: () => Promise<{ default: ComponentType<PlayerProps<C>> }>, stages: (content: C) => number, keep = false): Entry {
  return { Player: dynamic(load) as unknown as Entry["Player"], stages: stages as Entry["stages"], keep };
}

/** One chunk per engine: visitors download only the one they open. */
export const players: Record<EngineId, Entry> = {
  memory: engine(() => import("./memory/Player"), () => 6),
  time: engine(() => import("./time/Player"), () => 3),
  illusion: engine(() => import("./illusion/Player"), () => 4),
  quiz: engine(() => import("./quiz/Player"), (c: QuizContent) => c.questions.length),
  detective: engine(() => import("./detective/Player"), () => 4),
  world: engine(() => import("./world/Player"), () => 5, true),
};
