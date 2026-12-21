import "server-only";
import type { EngineId, Result } from "./types";
import { scoreMemory } from "./memory/score";
import { scoreTime } from "./time/score";
import { scoreIllusion } from "./illusion/score";
import { scoreQuiz } from "./quiz/score";
import { quizContent } from "./quiz/config";
import { room313 } from "./detective/content";
import { scoreCase } from "./detective/score";
import { deadStars } from "./world/content";
import { scoreWorld } from "./world/score";

type Engine = {
  /** What the browser receives, after the access check. */
  content: (config: unknown) => unknown;
  /** Turns raw answers into a result. Throws when they are malformed. */
  score: (config: unknown, answers: unknown) => Result;
};

/** To add an engine: list its id in types.ts, its scorer here, and its player in players.tsx. */
export const engines: Record<EngineId, Engine> = {
  memory: { content: () => null, score: (_, a) => scoreMemory(a) },
  time: { content: () => null, score: (_, a) => scoreTime(a) },
  illusion: { content: () => null, score: (_, a) => scoreIllusion(a) },
  quiz: { content: quizContent, score: scoreQuiz },
  detective: { content: () => room313, score: (_, a) => scoreCase(a) },
  world: { content: () => deadStars, score: (_, a) => scoreWorld(a) },
};
