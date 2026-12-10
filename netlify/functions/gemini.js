// Gemini proxy: keeps the API key on the server, exposes one CORS-friendly endpoint.
exports.handler = async function (event) {
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, x-goog-api-key",
    "Access-Control-Max-Age": "86400"
  };

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: cors, body: "" };
  }
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers: cors, body: JSON.stringify({ error: { message: "Method not allowed" } }) };
  }

  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    return { statusCode: 500, headers: cors, body: JSON.stringify({ error: { message: "Server key not configured" } }) };
  }

  const match = (event.path || "").match(/\/v1beta\/.*$/);
  if (!match) {
    return { statusCode: 400, headers: cors, body: JSON.stringify({ error: { message: "Unsupported path" } }) };
  }

  const target = "https://generativelanguage.googleapis.com" + match[0] + (event.rawQuery ? "?" + event.rawQuery : "");
  const body = event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : (event.body || "");

  try {
    const upstream = await fetch(target, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: body
    });
    const text = await upstream.text();
    return {
      statusCode: upstream.status,
      headers: Object.assign({}, cors, { "Content-Type": "application/json" }),
      body: text
    };
  } catch (err) {
    return { statusCode: 502, headers: cors, body: JSON.stringify({ error: { message: "Upstream request failed" } }) };
  }
};
