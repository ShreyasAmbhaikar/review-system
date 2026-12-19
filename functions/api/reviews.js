import { getClinic, getDailyCapConfig } from "../_data/registry.js";

function getISTDateString() {
  const now = new Date();
  const istTime = new Date(now.getTime() + 330 * 60 * 1000);
  return istTime.toISOString().slice(0, 10);
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const slug = (url.searchParams.get("clinic") || "").trim().toLowerCase();
  const clinic = getClinic(slug);

  if (!clinic) {
    return new Response(JSON.stringify({ error: "Not found" }), {
      status: 404,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store"
      }
    });
  }

  let usedIds = [];
  let dailyCapReached = false;
  const today = getISTDateString();
  const capCfg = getDailyCapConfig(slug);

  if (env.REVIEW_KV) {
    try {
      const state = await env.REVIEW_KV.get(`clinic:${slug}`, "json");
      if (state && Array.isArray(state.usedIds)) {
        usedIds = state.usedIds;
      }
      if (state && state.dailyDate === today && typeof state.dailyCount === "number") {
        const effectiveCap =
          capCfg.min === capCfg.max
            ? capCfg.min
            : typeof state.dailyCap === "number"
              ? Math.min(capCfg.max, Math.max(capCfg.min, state.dailyCap))
              : capCfg.max;
        if (state.dailyCount >= effectiveCap) {
          dailyCapReached = true;
        }
      }
    } catch (err) {
      // Fallback to full list if KV read fails
    }
  }

  const usedSet = new Set(usedIds);
  let available = clinic.reviews
    .map((item, id) => ({ id, category: item.category, text: item.text }))
    .filter((item) => !usedSet.has(item.id));

  if (available.length === 0) {
    available = clinic.reviews.map((item, id) => ({
      id,
      category: item.category,
      text: item.text
    }));
  }

  return new Response(
    JSON.stringify({
      clinic: clinic.meta,
      reviews: available,
      dailyCapReached
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store"
      }
    }
  );
}
