import "server-only";
import { PLATFORMS, type Platform } from "../platforms";

/** What the hunt page offers. YouTube appears once its key is configured. */
export const offeredPlatforms = (): Platform[] => PLATFORMS.filter((p) => p !== "youtube" || !!process.env.YOUTUBE_API_KEY);
