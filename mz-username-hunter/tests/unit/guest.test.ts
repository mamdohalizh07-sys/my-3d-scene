import { describe, expect, it } from "vitest";
import { network, visitorKey } from "@/lib/server/guest";

describe("visitor key", () => {
  it("counts an IPv6 /64 as one visitor and maps v4-in-v6", () => {
    expect(network("2001:db8:1:2:aaaa::1")).toBe("2001:db8:1:2");
    expect(network("2001:0db8:0001:0002:0:0:0:9")).toBe("2001:db8:1:2");
    expect(network("2001:db8::1")).toBe("2001:db8:0:0");
    expect(network("::ffff:203.0.113.9")).toBe("203.0.113.9");
    expect(network("203.0.113.9")).toBe("203.0.113.9");
    expect(network("junk")).toBe("unknown");
  });
  it("never contains the address and ignores a made-up forwarded entry", () => {
    const key = (h: Record<string, string>) => visitorKey(new Headers(h), "secret");
    const real = key({ "x-forwarded-for": "203.0.113.9" });
    expect(real).toMatch(/^[0-9a-f]{32}$/);
    expect(key({ "x-forwarded-for": "1.2.3.4, 203.0.113.9" })).toBe(real);
    expect(key({ "x-nf-client-connection-ip": "203.0.113.9", "x-forwarded-for": "9.9.9.9" })).toBe(real);
  });
});
