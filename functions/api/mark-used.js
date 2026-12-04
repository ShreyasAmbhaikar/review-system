import { getClinic } from "../_data/registry.js";

function getISTDateString() {
  const now = new Date();
  const istTime = new Date(now.getTime() + 330 * 60 * 1000);
  return istTime.toISOString().slice(0, 10);
}

function randomCap7to13() {
  return Math.floor(Math.random() * 7) + 7; // 7..13 inclusive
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
      dailyCap: randomCap7to13(),
      dailyCount: 0
    };
  }

  if (!Array.isArray(state.usedIds)) {
    state.usedIds = [];
  }

  // Roll a fresh independent random cap (7..13) on a new IST day
  if (state.dailyDate !== today) {
    state.dailyDate = today;
    state.dailyCap = randomCap7to13();
    state.dailyCount = 0;
  }

  // Hard random daily cap check: skip KV write if today's cap is reached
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
    // Auto-reset if all reviews in this clinic's pool are exhausted
    if (state.usedIds.length >= clinic.reviews.length) {
      state.usedIds = [reviewId];
    } else {
      state.usedIds.push(reviewId);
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
