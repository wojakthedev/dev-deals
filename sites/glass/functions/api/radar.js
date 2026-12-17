// GET /api/radar
// Live "deal radar": scans recent Hacker News stories (public Algolia API) for
// free credits, free tiers, open-weight drops and promo codes for developers.
// Cached at the edge for 15 minutes so the page stays fast and polite.

const QUERIES = [
  'free credits', 'free tier', 'open weights', 'open-weight', 'free for students',
  'free api', 'promo code', 'startup credits', 'free gpu', 'price cut', 'now free'
];
const DEALISH = /(free|credit|open[- ]?weights?|students?|discount|promo|coupon|tier|grant|\$\d|price cut|cheaper|half[- ]price|% off|giveaway)/i;
const NOISE = /\b(bills?|laws?|lawsuits?|sues?|sued|bans?|banned|regulat\w*|senat\w*|congress\w*|kyc|court|politic\w*|government|taking down|layoffs?|arrest\w*|tariffs?|antitrust)\b/i;
const DEVISH = /\b(ai|llm|llms|model|models|api|apis|gpu|gpus|cloud|dev|developers?|code|coding|agent|agents|inference|weights|tokens?|claude|gpt|gemini|llama|qwen|deepseek|kimi|mistral|copilot|cursor|vercel|supabase|cloudflare|aws|azure|hosting|database|postgres|open[- ]?source|ide|cli|sdk)\b/i;
const DAY = 86400;

export async function onRequestGet(ctx) {
  const cache = typeof caches !== 'undefined' && caches.default ? caches.default : null;
  const key = new Request('https://devdeals.radar/api/radar/v1');
  if (cache) {
    const hit = await cache.match(key);
    if (hit) return hit;
  }
  let items = [];
  try { items = await collect(); } catch { items = []; }
  const res = new Response(JSON.stringify({
    source: 'Hacker News via Algolia',
    updated: new Date().toISOString(),
    items
  }), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=900',
      'access-control-allow-origin': '*'
    }
  });
  if (cache && items.length && ctx && ctx.waitUntil) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

async function collect(days = 21, limit = 24) {
  const since = Math.floor(Date.now() / 1000) - days * DAY;
  const settled = await Promise.allSettled(QUERIES.map(q =>
    fetch(`https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(q)}&tags=story&numericFilters=created_at_i>${since},points>2&hitsPerPage=40`, {
      headers: { 'user-agent': 'DevDeals-Radar/1.0 (+https://pages.dev)' }
    }).then(r => (r.ok ? r.json() : { hits: [] }))
  ));
  const seen = new Set();
  const out = [];
  for (const s of settled) {
    if (s.status !== 'fulfilled') continue;
    for (const h of s.value.hits || []) {
      const title = String(h.title || '').trim();
      if (!title || seen.has(h.objectID)) continue;
      if (!DEALISH.test(title) || !DEVISH.test(title) || NOISE.test(title)) continue;
      seen.add(h.objectID);
      let host = 'news.ycombinator.com';
      try { if (h.url) host = new URL(h.url).hostname.replace(/^www\./, ''); } catch { /* keep default */ }
      out.push({
        id: h.objectID,
        title,
        url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
        hn: `https://news.ycombinator.com/item?id=${h.objectID}`,
        points: h.points || 0,
        comments: h.num_comments || 0,
        at: h.created_at,
        host
      });
    }
  }
  out.sort((a, b) => score(b) - score(a));
  return out.slice(0, limit);
}

function score(i) {
  const ageH = (Date.now() - Date.parse(i.at)) / 3600000;
  return (i.points + 2 * i.comments) / Math.pow(Math.max(ageH, 0) + 2, 0.8);
}
