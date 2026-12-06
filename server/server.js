// Local server for the desktop app: serves the built game and relays AI calls that a
// browser can't make directly (self-hosted endpoints without CORS headers).
import express from "express";
import path from "path";
import url from "url";
import { crossOriginWriteAllowed } from "./security.js";

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;
const distDir = path.join(__dirname, "../dist");

const sendError = (res, statusCode, error) => {
  res.status(statusCode).json({ error: error instanceof Error ? error.message : String(error) });
};

// Any page the player visits could POST to localhost; only the game itself (same origin) or a
// local native client may drive the relay or shut the server down.
app.use((req, res, next) => {
  const decision = crossOriginWriteAllowed({
    method: req.method,
    origin: req.headers.origin,
    host: req.headers.host,
    remoteAddress: req.socket?.remoteAddress,
    allowAll: process.env.OH_ALLOW_CROSS_ORIGIN === "1",
  });
  if (decision.allowed) return next();
  return sendError(res, 403, new Error("Cross-origin write blocked. Set OH_ALLOW_CROSS_ORIGIN=1 on the server to allow it."));
});

app.post("/api/ai/relay", express.json({ limit: "64mb" }), async (req, res) => {
  const controller = new AbortController();
  let completed = false;
  const abortUpstream = () => {
    if (!completed) controller.abort();
  };
  req.once("aborted", abortUpstream);
  res.once("close", abortUpstream);

  try {
    const { url: targetUrl, method = "POST", headers = {}, payload } = req.body ?? {};
    const target = new URL(String(targetUrl ?? ""));
    if (target.protocol !== "http:" && target.protocol !== "https:") {
      return sendError(res, 400, new Error("Only http(s) AI endpoints can be relayed."));
    }
    const upstream = await fetch(target, {
      method: method === "GET" ? "GET" : "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: method === "GET" ? undefined : JSON.stringify(payload ?? {}),
      signal: controller.signal,
    });
    const text = await upstream.text();
    completed = true;
    res.status(upstream.status);
    res.type(upstream.headers.get("content-type") || "application/json");
    res.send(text);
  } catch (error) {
    if (!controller.signal.aborted && !res.headersSent) sendError(res, 502, error);
  }
});

app.use(express.static(distDir));
app.get("*splat", (_req, res) => {
  res.sendFile(path.join(distDir, "index.html"));
});

const httpServer = app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});

httpServer.on("error", (error) => {
  if (error?.code === "EADDRINUSE") {
    console.error(`Port ${PORT} is already in use — the game is probably already running.`);
    console.error("Close the other instance, or set the PORT environment variable to use another port.");
    process.exit(1);
  }
  throw error;
});
