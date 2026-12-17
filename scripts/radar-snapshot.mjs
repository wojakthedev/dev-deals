// npm run radar  ->  refreshes data/radar.json from Hacker News using the same
// code the live /api/radar Pages Function runs. The sites ship this snapshot as
// an offline fallback.
import { writeFile } from 'node:fs/promises';
import { onRequestGet } from '../shared/functions/api/radar.js';

const res = await onRequestGet({ request: new Request('http://local/api/radar'), waitUntil() {} });
const json = await res.json();
await writeFile(new URL('../data/radar.json', import.meta.url), JSON.stringify(json, null, 2));
console.log(`radar: ${json.items.length} items`);
for (const i of json.items.slice(0, 12)) console.log(`  ${String(i.points).padStart(4)}  ${i.title}`);
