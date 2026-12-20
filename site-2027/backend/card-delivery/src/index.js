const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", ...headers }
});

function cors(env, request) {
  const origin = request.headers.get("origin") || "";
  const allowed = env.ALLOWED_ORIGIN || "*";
  return {
    "access-control-allow-origin": allowed === "*" ? "*" : (origin === allowed ? origin : allowed),
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type, x-bothelp-secret",
    "access-control-max-age": "86400",
    "vary": "Origin"
  };
}

function publicBase(request, env) {
  return (env.PUBLIC_BASE_URL || new URL(request.url).origin).replace(/\/$/, "");
}

async function saveCard(request, env) {
  const form = await request.formData();
  const file = form.get("card");
  if (!(file instanceof File) || file.type !== "image/png") {
    return json({ error: "PNG card is required" }, 400, cors(env, request));
  }
  if (file.size > 8 * 1024 * 1024) {
    return json({ error: "Card is too large" }, 413, cors(env, request));
  }

  const id = crypto.randomUUID().replaceAll("-", "");
  const createdAt = Date.now();
  const expiresAt = createdAt + 48 * 60 * 60 * 1000;
  const metadataRaw = String(form.get("metadata") || "{}").slice(0, 1800);
  await env.CARDS.put(`cards/${id}.png`, await file.arrayBuffer(), {
    expirationTtl: 48 * 60 * 60,
    metadata: {
      createdAt: String(createdAt),
      expiresAt: String(expiresAt),
      metadata: metadataRaw
    }
  });
  return json({ cardId: id, expiresAt: new Date(expiresAt).toISOString() }, 201, cors(env, request));
}

async function getCard(request, env, cardId) {
  const { value, metadata } = await env.CARDS.getWithMetadata(`cards/${cardId}.png`, "arrayBuffer");
  if (!value) return new Response("Not found", { status: 404 });
  const expiresAt = Number(metadata?.expiresAt || 0);
  if (expiresAt && expiresAt < Date.now()) return new Response("Expired", { status: 410 });
  return new Response(value, {
    headers: {
      "content-type": "image/png",
      "cache-control": "private, max-age=300",
      "content-disposition": "inline; filename=wish-card-2027.png"
    }
  });
}

async function sendTelegram(env, userId, cardUrl, firstName) {
  if (!env.TELEGRAM_BOT_TOKEN) throw new Error("TELEGRAM_BOT_TOKEN is not configured");
  const captionName = firstName ? `${firstName}, ваша` : "Ваша";
  const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendPhoto`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: userId,
      photo: cardUrl,
      caption: `${captionName} карта желаний 2027 готова.\n\nСохраните её и иногда возвращайтесь к простому вопросу: «Я всё ещё этого хочу?»`
    })
  });
  const body = await response.json();
  if (!response.ok || !body.ok) throw new Error(body.description || "Telegram delivery failed");
}

async function sendMax(env, userId, cardUrl, firstName) {
  if (!env.MAX_BOT_TOKEN) throw new Error("MAX_BOT_TOKEN is not configured");
  const captionName = firstName ? `${firstName}, ваша` : "Ваша";
  const url = new URL("https://platform-api2.max.ru/messages");
  url.searchParams.set("user_id", userId);
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "authorization": env.MAX_BOT_TOKEN,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      text: `${captionName} карта желаний 2027 готова.\n\nСохраните её и иногда возвращайтесь к простому вопросу: «Я всё ещё этого хочу?»`,
      attachments: [{ type: "image", payload: { url: cardUrl } }]
    })
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.success === false) throw new Error(body.message || "MAX delivery failed");
}

async function deliverCard(request, env) {
  const secret = request.headers.get("x-bothelp-secret");
  if (!env.BOTHELP_WEBHOOK_SECRET || secret !== env.BOTHELP_WEBHOOK_SECRET) {
    return json({ error: "Unauthorized" }, 401);
  }
  const payload = await request.json();
  const cardId = String(payload.card_id || "");
  const channel = String(payload.channel || "").toLowerCase();
  const userId = String(payload.user_id || "");
  const firstName = String(payload.first_name || "").slice(0, 80);
  if (!/^[a-f0-9]{32}$/.test(cardId) || !userId || !["telegram", "max"].includes(channel)) {
    return json({ error: "card_id, channel and user_id are required" }, 400);
  }

  const object = await env.CARDS.get(`cards/${cardId}.png`, "arrayBuffer");
  if (!object) return json({ error: "Card not found or expired" }, 404);
  const cardUrl = `${publicBase(request, env)}/cards/${cardId}/image`;

  if (channel === "telegram") await sendTelegram(env, userId, cardUrl, firstName);
  if (channel === "max") await sendMax(env, userId, cardUrl, firstName);

  return json({ success: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(env, request) });
    if (request.method === "GET" && url.pathname === "/health") return json({ ok: true }, 200, cors(env, request));
    if (request.method === "POST" && url.pathname === "/cards") return saveCard(request, env);

    const cardMatch = url.pathname.match(/^\/cards\/([a-f0-9]{32})\/image$/);
    if (request.method === "GET" && cardMatch) return getCard(request, env, cardMatch[1]);
    if (request.method === "POST" && url.pathname === "/deliver") return deliverCard(request, env);
    return json({ error: "Not found" }, 404, cors(env, request));
  }
};
