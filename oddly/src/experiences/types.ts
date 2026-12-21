import type { L } from "@/lib/i18n";

export const engineIds = ["memory", "time", "illusion", "quiz", "detective", "world"] as const;
export type EngineId = (typeof engineIds)[number];

/** Every engine reports in this shape, so one result screen serves them all. */
export type Result = {
  score: number;
  headline: L;
  summary: L;
  meters: { label: L; value: number }[];
  facts: { title: L; note: L; ok: boolean }[];
  /** Markers achievements can look for. */
  flags: string[];
};

export type Answers = Record<string, unknown>;
/** Saved after every stage, so a visitor can leave and come back. */
export type SavedState = { stage: number; answers: Answers };

/** The shell owns stage and answers; an engine only renders a stage and reports back. */
export type PlayerProps<C = unknown> = {
  content: C;
  stage: number;
  answers: Answers;
  /** Merges answers and moves on. After the last stage the shell asks the server for the result. */
  advance: (answers: Answers) => void;
};
