import { validateUsername } from "../platforms";
import type { PlatformVerifier } from "./types";

/**
 * Snapchat publishes no endpoint for username lookups, so this verifier runs
 * in candidate mode: it applies the naming rules locally and never contacts
 * Snapchat. A final answer comes from the user trying the name in the app.
 */
export function createSnapchatVerifier(): PlatformVerifier {
  return {
    platform: "snapchat",
    usesNetwork: false,
    async check(username) {
      return validateUsername("snapchat", username)
        ? { status: "invalid", method: "rules", reason: "rule_violation", completed: true }
        : { status: "unconfirmed", method: "none", reason: "no_official_method", completed: true };
    },
  };
}
