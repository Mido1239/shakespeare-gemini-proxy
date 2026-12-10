// Gemini proxy for Vercel: keeps the API key on the server, adds CORS,
// and only answers requests coming from the GitHub Pages site.
// Called as /api/gemini?path=/v1beta/models/<model>:generateContent
const ALLOWED_ORIGIN = "https://mido1239.github.io";

function callerAllowed(req) {
  const origin = req.headers.origin || "";
  if (origin) return origin === ALLOWED_ORIGIN;
  const ref = req.headers.referer || req.headers.referrer || "";
  if (ref) return ref.indexOf(ALLOWED_ORIGIN + "/") === 0;
  return false;
}

module.exports = async function handler(req, res) {
  const allowed = callerAllowed(req);

  if (allowed) {
    res.setHeader("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Access-Control-Max-Age", "86400");
    res.setHeader("Vary", "Origin, Referer");
  }

  if (!allowed) {
    res.status(403).json({ error: { message: "Origin not allowed" } });
    return;
  }

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  if (req.method !== "POST") {
    res.status(405).json({ error: { message: "Method not allowed" } });
    return;
  }

  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    res.status(500).json({ error: { message: "Server key not configured" } });
    return;
  }

  const raw = req.query && req.query.path ? String(req.query.path) : "";
  if (raw.indexOf("/v1beta/") !== 0 || raw.indexOf("..") !== -1) {
    res.status(400).json({ error: { message: "Unsupported path" } });
    return;
  }

  const target = "https://generativelanguage.googleapis.com" + raw;
  let body = "";
  if (typeof req.body === "string") {
    body = req.body;
  } else if (req.body && typeof req.body === "object") {
    body = JSON.stringify(req.body);
  }

  try {
    const upstream = await fetch(target, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: body
    });
    const text = await upstream.text();
    res.status(upstream.status);
    res.setHeader("Content-Type", "application/json");
    res.send(text);
  } catch (err) {
    res.status(502).json({ error: { message: "Upstream request failed" } });
  }
};
