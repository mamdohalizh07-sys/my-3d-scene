import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MZ USERNAME HUNTER", short_name: "MZ HUNTER", start_url: "/", display: "standalone", background_color: "#08070c", theme_color: "#08070c",
    icons: [{ src: "/icon.svg", type: "image/svg+xml", sizes: "any" }],
  };
}
