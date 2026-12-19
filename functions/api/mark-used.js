import { getClinic, getDailyCapConfig, rollDailyCap } from "../_data/registry.js";

const IP_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes
const MAX_RECENT_IPS = 15;

function getISTDateString() {
  const now = new Date();
  const istTime = new Date(now.getTime() + 330 * 60 * 1000);
  return istTime.toISOString().slice(0, 10);
}

async function hashIp(ip) {
  if (!ip) return "";
  const data = new TextEncoder().encode(ip);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .slice(0, 6)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), {
      status: 400,
      headers: { "Content-Type": "application/json" }
    });
  }

  const slug = String(body.clinic || "").trim().toLowerCase();
  const reviewId = Number(body.reviewId);
  const clinic = getClinic(slug);

  if (!clinic || !Number.isInteger(reviewId) || reviewId < 0 || reviewId >= clinic.reviews.length) {
    return new Response(JSON.stringify({ error: "Invalid clinic or reviewId" }), {
      status: 400,
      headers: { "Content-Type": "application/json" }
    });
  }

  if (!env.REVIEW_KV) {
    return new Response(JSON.stringify({ ok: true, kvConfigured: false }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  }

  const key = `clinic:${slug}`;
  const today = getISTDateString();
  const nowMs = Date.now();
  const clientIp = request.headers.get("CF-Connecting-IP") || "";
  const ipHash = await hashIp(clientIp);
  const capCfg = getDailyCapConfig(slug);

  let state = null;
  try {
    state = await env.REVIEW_KV.get(key, "json");
  } catch (e) {
    state = null;
  }

  if (!state || typeof state !== "object") {
    state = {
      usedIds: [],
      dailyDate: today,
      dailyCap: rollDailyCap(slug),
      dailyCount: 0,
      recentIps: []
    };
  }

  if (!Array.isArray(state.usedIds)) state.usedIds = [];
  if (!Array.isArray(state.recentIps)) state.recentIps = [];

  // Roll a fresh per-clinic cap on a new IST day
  if (state.dailyDate !== today) {
    state.dailyDate = today;
    state.dailyCap = rollDailyCap(slug);
    state.dailyCount = 0;
  } else if (capCfg.min === capCfg.max) {
    // Enforce fixed cap immediately even on existing same-day records
    state.dailyCap = capCfg.min;
  } else if (typeof state.dailyCap !== "number" || state.dailyCap < capCfg.min || state.dailyCap > capCfg.max) {
    state.dailyCap = rollDailyCap(slug);
  }

  // Prune expired IP entries older than 5 minutes
  state.recentIps = state.recentIps.filter(
    (entry) => entry && typeof entry.t === "number" && nowMs - entry.t < IP_COOLDOWN_MS
  );

  // 5-minute IP burst cooldown: skip KV write if same IP submitted within 5 mins
  if (ipHash && state.recentIps.some((entry) => entry.h === ipHash)) {
    return new Response(
      JSON.stringify({ ok: true, ipCooldown: true }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" }
      }
    );
  }

  // Hard daily cap check: skip KV write if today's cap is reached
  if (state.dailyCount >= state.dailyCap) {
    return new Response(
      JSON.stringify({
        ok: true,
        capReached: true,
        dailyCount: state.dailyCount,
        dailyCap: state.dailyCap
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" }
      }
    );
  }

  if (!state.usedIds.includes(reviewId)) {
    if (state.usedIds.length >= clinic.reviews.length) {
      state.usedIds = [reviewId];
    } else {
      state.usedIds.push(reviewId);
    }
  }

  if (ipHash) {
    state.recentIps.push({ h: ipHash, t: nowMs });
    if (state.recentIps.length > MAX_RECENT_IPS) {
      state.recentIps = state.recentIps.slice(-MAX_RECENT_IPS);
    }
  }

  state.dailyCount += 1;
  await env.REVIEW_KV.put(key, JSON.stringify(state));

  return new Response(
    JSON.stringify({
      ok: true,
      capReached: false,
      dailyCount: state.dailyCount,
      dailyCap: state.dailyCap
    }),
    {
      status: 200,
      headers: { "Content-Type": "application/json" }
    }
  );
}
