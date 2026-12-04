import { getClinic } from "../_data/registry.js";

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
  if (env.REVIEW_KV) {
    try {
      const state = await env.REVIEW_KV.get(`clinic:${slug}`, "json");
      if (state && Array.isArray(state.usedIds)) {
        usedIds = state.usedIds;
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
      reviews: available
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
