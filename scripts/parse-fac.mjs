// Parse saved findaicredits.com deal pages into data/raw/src/fac/deals.json
import fs from 'node:fs'; import path from 'node:path';
const dir = process.argv[2]; const out = [];
const dec = s => s.replace(/&amp;/g,'&').replace(/&#x27;|&#39;/g,"'").replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>');
for (const f of fs.readdirSync(dir)) {
  const h = fs.readFileSync(path.join(dir, f), 'utf8');
  const meta = n => dec((h.match(new RegExp(`<meta (?:name|property)="${n}" content="([^"]*)"`)) || [])[1] || '');
  const links = [...new Set([...h.matchAll(/href="(https?:\/\/[^"]+)"/g)].map(m => dec(m[1])))]
    .filter(u => !/findaicredits|googletagmanager|google-analytics|x\.com\/|twitter\.com|linkedin|facebook|instagram|youtube|reddit/.test(u));
  const main = (h.match(/<main[\s\S]*?<\/main>/) || [h])[0].replace(/<script[\s\S]*?<\/script>/g,'');
  const text = dec(main.replace(/<[^>]+>/g, '\n')).split('\n').map(s => s.trim()).filter(Boolean);
  out.push({ slug: f.replace('.html',''), title: meta('og:title') || dec((h.match(/<title>([^<]*)/)||[])[1]||''), desc: meta('description'), links, text: text.slice(0, 80) });
}
fs.writeFileSync(path.join(dir, '..', 'deals.json'), JSON.stringify(out, null, 1));
console.log(out.length);
