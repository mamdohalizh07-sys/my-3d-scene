"use client";

import dynamic from "next/dynamic";

/** three.js is heavy, so it loads after the text is readable. */
export const LazyHero = dynamic(() => import("./HeroScene"), { ssr: false });
