// Local stand-in for TikTok's oEmbed endpoint. Used by the tests only.
// The first letter of the name picks the behaviour.
import http from "node:http";
let hits = 0;
http.createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/hits") return res.end(String(hits));
  if (u.pathname !== "/oembed") return res.writeHead(404).end();
  hits++;
  const name = decodeURIComponent((u.searchParams.get("url") ?? "").split("@")[1] ?? "");
  const json = (status, body) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
  if (name[0] === "t") return json(200, { version: "1.0", type: "rich", author_url: `https://www.tiktok.com/@${name}`, provider_name: "TikTok" });
  if (name[0] === "r") return res.writeHead(429, { "retry-after": "60" }).end("slow down");
  return json(400, { code: 400, message: "Something went wrong" });
}).listen(4010, "127.0.0.1");
