// Gemini proxy for Vercel: keeps the API key on the server and adds CORS.
// Called as /api/gemini?path=/v1beta/models/<model>:generateContent
module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-goog-api-key");
  res.setHeader("Access-Control-Max-Age", "86400");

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
