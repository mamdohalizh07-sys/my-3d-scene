"use client";

import dynamic from "next/dynamic";
import type { EngineId, SavedState } from "@/experiences/types";
import { useLocale } from "./LocaleContext";

export type PlayerShellProps = {
  slug: string; title: string; engine: EngineId; content: unknown; saved: SavedState | null; signedIn: boolean;
};

function Loading() {
  const { t } = useLocale();
  return <p className="grid min-h-dvh place-content-center text-mute" role="status">{t("exp.loading")}</p>;
}

/** Browser only: a guest's saved stage lives in local storage. */
export const Player = dynamic<PlayerShellProps>(() => import("./PlayerShell"), { ssr: false, loading: Loading });
