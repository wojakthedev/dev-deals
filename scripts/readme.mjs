// Writes README.md from the deal data. Run after scripts/build.mjs glass.
import { readFile, writeFile } from 'node:fs/promises';
const js = await readFile('sites/glass/public/data/deals.js', 'utf8');
const data = JSON.parse(js.slice(js.indexOf('{'), js.lastIndexOf('}') + 1));
const S = 'https://devdeals.site', today = new Date().toISOString().slice(0, 10);
const live = data.deals.filter(d => !(d.expires && d.expires < today) && !(d.tags || []).includes('christmas'));
const cell = x => String(x || '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
const card = d => (d.kind === 'discount' ? 'Paid offer' : d.card === false ? 'No' : d.card === true ? 'Yes' : 'Check');
const top = id => live.filter(d => d.cat === id).sort((a, b) => (b.hot ? 1 : 0) - (a.hot ? 1 : 0) || (b.usd || 0) - (a.usd || 0)).slice(0, 10);
await writeFile('README.md', `# DevDeals

Free AI APIs, open models, cloud credits, free hosting, student offers and startup programs for developers. ${data.deals.length.toLocaleString('en-US')} deals, each with its own page, the claim steps and a link to the official provider.

**Website: [devdeals.site](${S}/)**

## Start here

- [Free AI APIs with no credit card](${S}/free-ai-api-no-credit-card/)
- [Free hosting with no credit card](${S}/free-hosting-no-credit-card/)
- [Student discounts worldwide](${S}/student-discounts-worldwide/)
- [Startup programs for bootstrapped startups](${S}/startup-programs-for-bootstrapped-startups/)
- [Free software for open source projects](${S}/open-source-programs/)
- [Uncensored AI models](${S}/uncensored-ai-models/)
- [Developer deals statistics](${S}/developer-deals-statistics/)

${data.cats.map(c => `## ${c.label}\n\n| Offer | Value | What you get | Card needed |\n| --- | --- | --- | --- |\n${top(c.id).map(d => `| [${cell(d.name)}](${S}/${d.slug}) | ${cell([d.value, d.valueNote].filter(Boolean).join(' '))} | ${cell(d.pitch)} | ${card(d)} |`).join('\n')}\n\n[See all ${data.deals.filter(d => d.cat === c.id).length} ${c.label} deals](${S}/${c.slug}/)`).join('\n\n')}

## About

Limits and prices change, so confirm them on the provider's page. To suggest a deal or report a dead one, message [@wojakthedev](https://x.com/wojakthedev) on X with the official link.
`);
console.log('README.md written');
