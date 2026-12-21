"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { completeExperience } from "@/app/actions";
import { clearResults, readResults } from "@/lib/local";

/** Hands results played before signing in over to the account. */
export function GuestSync() {
  const router = useRouter();
  useEffect(() => {
    const pending = Object.entries(readResults());
    if (!pending.length) return;
    clearResults(); // first, so a second tab cannot send them too
    (async () => {
      for (const [slug, { answers }] of pending) await completeExperience(slug, answers);
      router.refresh();
    })().catch(() => {});
  }, [router]);
  return null;
}
