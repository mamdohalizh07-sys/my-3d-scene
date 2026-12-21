import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";

/** Folds the script and stylesheet into index.html, so the demo is a single file. */
const oneFile: Plugin = {
  name: "one-file",
  enforce: "post",
  generateBundle(_, bundle) {
    const html = bundle["index.html"];
    if (html?.type !== "asset") return;
    let page = String(html.source).replace(/<script type="module"[^>]*><\/script>|<link rel="stylesheet"[^>]*>/g, "");
    for (const [name, file] of Object.entries(bundle)) {
      if (file.type === "chunk") page = page.replace("</body>", () => `<script type="module">${file.code.replaceAll("</script", "<\\/script")}</script></body>`);
      else if (name.endsWith(".css")) page = page.replace("</head>", () => `<style>${file.source}</style></head>`);
      else continue;
      delete bundle[name];
    }
    html.source = page;
  },
};

export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  define: { "process.env.NODE_ENV": '"production"' },
  resolve: { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } },
  build: { outDir: "dist", emptyOutDir: true, assetsInlineLimit: 1e7, chunkSizeWarningLimit: 5000, modulePreload: false },
  plugins: [oneFile],
});
