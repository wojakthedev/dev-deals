// Pulls brand marks from the Simple Icons project (CC0) at build time and keeps
// only the raw path data, so the sites never load third-party SVG at runtime.
import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const { deals } = JSON.parse(await readFile(new URL('data/deals.json', root), 'utf8'));
const slugs = [...new Set(deals.map(d => d.icon).filter(Boolean))].sort();

const SAFE_PATH = /^[MmLlHhVvCcSsQqTtAaZz0-9.,\-\se]+$/;
const out = {};
const missing = [];

await Promise.all(slugs.map(async slug => {
  try {
    const res = await fetch(`https://cdn.jsdelivr.net/npm/simple-icons@latest/icons/${slug}.svg`);
    if (!res.ok) { missing.push(`${slug} (${res.status})`); return; }
    const svg = await res.text();
    const m = svg.match(/<path[^>]*\sd="([^"]+)"/);
    if (!m || !SAFE_PATH.test(m[1])) { missing.push(`${slug} (unparsable)`); return; }
    out[slug] = m[1];
  } catch (e) {
    missing.push(`${slug} (${e.message})`);
  }
}));

await writeFile(new URL('data/icons.json', root), JSON.stringify(out, null, 0));
console.log(`icons: ${Object.keys(out).length} ok`);
if (missing.length) console.log(`missing (monogram fallback): ${missing.join(', ')}`);
