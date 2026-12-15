const http = require("node:http");
const { compatibility } = require("./compat.cjs");
const { version } = require("../package.json");
const { randomInt } = require("node:crypto");
function bridge(port, notify, guide = () => null) {
  const pin = () => String(randomInt(100000, 1000000));
  let code = pin(),
    failures = 0,
    until = 0;
  const server = http.createServer(async (req, res) => {
    if (
      req.headers.origin !== "https://kitsu.games" ||
      req.headers.host !== "127.0.0.1:" + server.address().port
    )
      return res.writeHead(403).end();
    const headers = {
      "Access-Control-Allow-Origin": "https://kitsu.games",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type,X-Pair",
      "Access-Control-Allow-Private-Network": "true",
      "Cache-Control": "no-store",
      "Content-Type": "application/json",
    };
    const reply = (status, data = {}) =>
      res.writeHead(status, headers).end(JSON.stringify(data));
    if (req.method === "OPTIONS") return reply(204);
    try {
      const u = new URL("http://127.0.0.1" + req.url);
      const script = u.searchParams.get("script");
      const status = compatibility({
        appVersion: version,
        scriptVersion: script,
        appAcceptsScript: "^" + version.split(".")[0] + ".0.0",
        scriptAcceptsApp: u.searchParams.get("accepts"),
      });
      if (req.method === "GET" && u.pathname === "/health") {
        notify({ script, status });
        return reply(200, { version, status });
      }
      if (
        req.method !== "POST" ||
        !["/sync", "/guide"].includes(u.pathname) ||
        status !== "compatible"
      )
        return reply(400);
      if (Date.now() < until) return reply(429);
      if (req.headers["x-pair"] !== code) {
        if (++failures >= 5) {
          until = Date.now() + 60000;
          failures = 0;
        }
        return reply(403);
      }
      code = pin();
      failures = 0;
      notify({ code });
      if (u.pathname === "/guide") return reply(200, { guide: guide() });
      let data = "";
      req.setEncoding("utf8");
      for await (const part of req) {
        data += part;
        if (data.length > 3000000) return reply(413);
      }
      const obj = JSON.parse(data);
      if (!obj?.owned) return reply(400);
      notify({ collection: obj });
      return reply(200, { ok: true });
    } catch {
      return reply(400);
    }
  });
  server.listen(port, "127.0.0.1", () => notify({ code }));
  return server;
}
module.exports = { bridge };
