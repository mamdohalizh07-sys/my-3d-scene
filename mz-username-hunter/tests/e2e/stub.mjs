// Local stand-in for TikTok's oEmbed endpoint. Used by the tests only.
// The first letter of the name picks the behaviour.
import http from "node:http";
let hits = 0;
http.createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/hits") return res.end(String(hits));
  // Profile pages. Second letter "p" = private, "b" = banned, "x" = refused, anything else = no account.
  if (u.pathname.startsWith("/@")) {
    const n = decodeURIComponent(u.pathname.slice(2));
    if (n[1] === "x") return res.writeHead(403).end();
    const detail = n[1] === "p" ? { statusCode: 10222, userInfo: { user: { uniqueId: n } } } : { statusCode: 10221, statusMsg: n[1] === "b" ? "user banned" : "" };
    return res.writeHead(200, { "content-type": "text/html" }).end(`<html><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify({ __DEFAULT_SCOPE__: { "webapp.user-detail": detail } })}</script></html>`);
  }
  if (u.pathname !== "/oembed") return res.writeHead(404).end();
  hits++;
  const name = decodeURIComponent((u.searchParams.get("url") ?? "").split("@")[1] ?? "");
  const json = (status, body) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
  if (name[0] === "t") return json(200, { version: "1.0", type: "rich", author_url: `https://www.tiktok.com/@${name}`, provider_name: "TikTok" });
  if (name[0] === "r") return res.writeHead(429, { "retry-after": "60" }).end("slow down");
  return json(400, { code: 400, message: "Something went wrong" });
}).listen(4010, "127.0.0.1");
