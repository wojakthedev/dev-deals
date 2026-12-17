// Download a real logo for every deal that has no Simple Icon.
// Saves PNGs to data/logos/<host>.png and writes data/logos.json (host -> file).
// Usage: node scripts/fetch-logos.mjs [--retry]
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const deals = JSON.parse(await readFile(new URL('data/deals.json', root), 'utf8')).deals;
const icons = JSON.parse(await readFile(new URL('data/icons.json', root), 'utf8'));
const dir = new URL('data/logos/', root);
await mkdir(dir, { recursive: true });
const mapFile = new URL('data/logos.json', root);
let map = {};
try { map = JSON.parse(await readFile(mapFile, 'utf8')); } catch {}

const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, '').toLowerCase(); } catch { return null; } };
const hosts = [...new Set(deals.filter(d => !(d.icon && icons[d.icon])).map(d => hostOf(d.url)).filter(Boolean))]
  .filter(h => !(h in map) || (process.argv.includes('--retry') && map[h] === null));

// PNG width from the IHDR chunk; 0 when not a PNG.
const pngW = b => (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) ? b.readUInt32BE(16) : 0;

async function get(host) {
  const tries = [host];
  const parts = host.split('.');
  if (parts.length > 2) tries.push(parts.slice(-2).join('.'));
  for (const h of tries) {
    const url = `https://t2.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://${h}&size=128`;
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'DevDealsBot/1.0 (+https://devdeals.pages.dev)' }, signal: AbortSignal.timeout(15000) });
      if (!r.ok) continue;
      const b = Buffer.from(await r.arrayBuffer());
      if (pngW(b) >= 32) return b;
    } catch {}
  }
  return null;
}

let done = 0, ok = 0;
const queue = hosts.slice();
async function worker() {
  while (queue.length) {
    const h = queue.shift();
    const b = await get(h);
    if (b) { await writeFile(new URL(h + '.png', dir), b); map[h] = h + '.png'; ok++; }
    else map[h] = null;
    if (++done % 100 === 0) { console.log(`${done}/${hosts.length} (${ok} logos)`); await writeFile(mapFile, JSON.stringify(map, null, 1)); }
  }
}
await Promise.all(Array.from({ length: 12 }, worker));
await writeFile(mapFile, JSON.stringify(map, null, 1));
console.log(`done: ${ok}/${hosts.length} new logos, ${Object.values(map).filter(Boolean).length} total`);
