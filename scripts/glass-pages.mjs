// Generates the Glass edition's standalone pages (/store/ and one per category,
// e.g. /students/) from sites/glass/public/index.html, so nav, footer, bag and
// detail sheet stay identical to the home page. Called by build.mjs for glass.
import { readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises';
import { TOPICS, i18nPages, alternates, topicOfEnglish, amount } from './glass-i18n.mjs';
import path from 'node:path';

const SITE = 'https://devdeals.site';

// Deal pages Google has already shown in search (Search Console, December 2026).
const SEARCHED = new Set(["alibaba-cloud-free-trial", "amd-ai-developer-program", "anthropic-ai-for-science-program", "anthropic-claude-campus-builder-club", "antler-disrupt-ai-credits-and-perks", "appetize", "appfigures", "at-and-t-student", "autumn", "b-and-h-photo-video", "baseten-ai-startup-program", "canva", "composio", "ctlogs-dev", "devnet-academy", "digitalocean-hatch-startup-credits", "divisare", "docker-sandboxes-250-credit", "e2b-free-hobby-tier-and-100-usage-credits", "educative", "flipkart", "github-codespaces-pro", "github-education-student-developer-pack", "github-foundations-certification", "gitlab-com", "google-ai-plus-x-internshala", "google-antigravity-individual", "google-cloud-free-trial", "google-colab-pro", "gorails", "jetbrains-for-students", "kickresume", "lambda-research-grant-up-to-5-000", "lastpass", "layercall", "linkedin-learning", "microsoft-azure-azure-for-students", "microsoft-azure-document-intelligence-free-tier", "microsoft-azure-for-teens", "miro-education", "nebius-builder-program", "newegg", "novita-sandbox-100-free-credits", "numverify", "opencv-university", "oracle-academy-cloud-program", "oracle-cloud-oracle-always-free", "parsec", "perplexity-pro", "planet-labs", "polypane", "railway", "railway-free-plan-and-trial-credits", "read-ai", "rizamo", "roadmap-sh", "sap-learning-hub", "sarvam-ai-startup-program", "savethestudent", "scraperapi-free-plan", "scrapfly-free-plan", "sendstreak", "sheerid", "snap-on", "squarespace", "stardesk", "tencent-cloud", "thunder-compute", "together-ai-startup-accelerator", "unity-student", "uploadcare-com", "vaadin", "vatnode", "visual-studio-code", "waffle-forever", "wiro-for-students", "zipcodebase"]);
export async function buildGlassPages(root, data) {
  const pub = path.join(root, 'sites/glass/public');
  const home = (await readFile(path.join(pub, 'index.html'), 'utf8')).replace(/\r\n/g, '\n');
  const cut = (a, b) => {
    const i = home.indexOf(a), j = home.indexOf(b, i);
    if (i < 0 || j < 0) throw new Error(`glass-pages: marker not found: ${a} / ${b}`);
    return home.slice(i, j + b.length);
  };
  const header = cut('<header class="nav-wrap">', '</header>');
  const bg = cut('<div class="bg" aria-hidden="true">', '<div class="grain"></div>\n</div>');
  const tail = home.slice(home.indexOf('<footer class="foot">'), home.indexOf('</body>'));
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const COPY = {
    all: { h1: 'The whole <em>store</em>.', lede: 'Every free tier, credit grant, open model and perk we track, on one shelf. Filter, sort, grab what you need.' },
    'ai-api': { h1: 'Free <em>AI APIs</em>.', lede: 'Free tiers, signup grants and recurring credits for LLM, image and speech APIs. Most need no card.' },
    open: { h1: 'Free <em>models</em>.', lede: 'Open-weight models you can download, fine-tune and ship. Licenses and sizes on every card.' },
    coding: { h1: 'Free <em>AI coding</em>.', lede: 'Coding agents, IDEs and review bots with real free plans, not just a 7-day trial.' },
    cloud: { h1: 'Free <em>compute</em>.', lede: 'Cloud credits and free GPU hours, from notebooks to $300 trial grants.' },
    stack: { h1: 'Free <em>hosting</em> & DBs.', lede: 'Free tiers to host, store, email and ship your app without a bill.' },
    server: { h1: 'Free <em>servers</em>.', lede: 'Free VPS, dev boxes, containers and bot or game servers. What you get, the catch, and whether a card is needed.' },
    student: { h1: 'Free stuff for <em>students</em>.', lede: 'Verify once and unlock domains, cloud credit, IDEs, courses and Pro plans. Most of it comes through the GitHub Student Developer Pack.' },
    startup: { h1: 'Startup <em>credits</em>.', lede: 'The big programs for founders: up to six figures in cloud and AI credit.' },
    perk: { h1: 'Codes & <em>perks</em>.', lede: 'Promo codes, referral bonuses and limited-time perks. These move fast.' }
  };

  const STUDENT_EXTRA = `
  <section class="section student-guide" aria-labelledby="sg-title">
    <header class="sec-head">
      <div>
        <p class="kicker">N° 02 <span>Get verified</span></p>
        <h2 id="sg-title">One check, <em>dozens</em> of unlocks.</h2>
        <p class="sec-sub">Most student deals hang off one verification. Do it once, then claim the rest in an afternoon.</p>
      </div>
    </header>
    <ol class="how-grid">
      <li class="how-card glass">
        <span class="how-n">01</span>
        <h3>Verify with GitHub Education</h3>
        <p>Apply at education.github.com with your school email or a photo of your student ID. Approval usually takes a few days.</p>
        <a class="btn btn-dark btn-sm" href="https://education.github.com/pack" target="_blank" rel="noopener">Open GitHub Education ↗</a>
      </li>
      <li class="how-card glass">
        <span class="how-n">02</span>
        <h3>Grab the pack offers</h3>
        <p>Domains, Heroku, DigitalOcean, MongoDB, 1Password, Frontend Masters and more redeem from the pack page with your GitHub login.</p>
        <a class="btn btn-glass btn-sm" href="/students/?q=pack">Show pack deals</a>
      </li>
      <li class="how-card glass">
        <span class="how-n">03</span>
        <h3>Claim the standalone ones</h3>
        <p>JetBrains, Figma, Azure for Students, AWS Educate and Miro verify on their own sites. Same school email works.</p>
        <a class="btn btn-glass btn-sm" href="/students/?sort=value">Biggest first</a>
      </li>
    </ol>
  </section>`;

  // Keyword targets per page (Serpstat US volumes, Dec 2026) -> title, h1, intro, FAQ
  const Y = new Date(data.updated).getUTCFullYear();
  const SEO = {
    'ai-api': { title: n => `Free AI API Keys & Free LLM APIs (${Y}): ${n} free tiers · DevDeals`, h1: 'Free AI APIs & free LLM API keys',
      blurb: 'Every free AI API we track: LLM free tiers, free API keys, signup credits and daily free models. Most need no card.',
      intro: 'Looking for a free AI API? These are the free LLM APIs and AI API keys you can use today: free tiers from model labs, free models on routers like OpenRouter and Groq, and signup credits from inference hosts. Each deal page shows the limits, how to get the key and a link to the official site.',
      faq: [['Is there a free AI API?', 'Yes. Google Gemini, Groq, OpenRouter, NVIDIA NIM, Mistral and many inference hosts offer free tiers or free models with rate limits. The list above has every one we track, with its limits.'],
        ['Can I get a free OpenAI or Claude API key?', 'OpenAI and Anthropic do not offer a permanent free API tier, but there are credit programs, startup and student grants, and routers that serve similar models for free. Check the deals tagged with OpenAI or Anthropic.'],
        ['Which free LLM API is best for coding?', 'Free models on OpenRouter, Groq and NVIDIA NIM are popular for coding agents, and Gemini Flash has a generous free tier. Limits change often, so check each deal page.']] },
    open: { title: n => `Free AI Models: ${n} open-weight & uncensored LLMs (${Y}) · DevDeals`, h1: 'Free AI models & open LLMs',
      blurb: 'Free open-weight models you can download, plus uncensored builds and how to run each one.',
      intro: 'Free AI models you can download and run yourself: open-weight LLMs like DeepSeek, Qwen, Gemma, GLM and Kimi, plus uncensored and abliterated builds. Each model page lists the license, size and the free ways to use it: chat online, a free API, or run it locally with LM Studio or Ollama.',
      faq: [['What is the best free LLM?', 'It depends on your hardware. Large MoE models like DeepSeek V4.1 Flash and Kimi lead the open leaderboards, while Gemma 4 and Qwen3.8-27B are strong picks for a single GPU.'],
        ['How do I run a free AI model locally?', 'Install LM Studio or Ollama, download a GGUF build of the model, and pick a size that fits your memory: roughly 0.6 GB per billion parameters at Q4.'],
        ['Are there uncensored AI models?', 'Yes. See the uncensored AI models page for abliterated and uncensored builds, with free hosts and download links.']] },
    coding: { title: n => `Free AI Coding Assistants (${Y}): Copilot Free, Codex & ${n} more · DevDeals`, h1: 'Free AI coding assistants',
      blurb: 'Coding agents, IDEs and review bots with real free plans: GitHub Copilot Free, Junie Lite, Grok Build (formerly Cursor) and more.',
      intro: 'The best free AI coding tools right now: GitHub Copilot Free, Grok Build (formerly Cursor), Junie Lite and JetBrains AI Free, Codex, Gemini CLI and dozens of coding agents with free plans. Each page shows the monthly limits and what you get without paying.',
      faq: [['Is GitHub Copilot free?', 'Yes. Copilot Free gives a monthly allowance of completions and chat, and verified students get Copilot Pro free.'],
        ['What is the best free AI coding assistant?', 'GitHub Copilot Free, Codex and Gemini CLI are popular free options, and JetBrains gives every account the Junie Lite agent for free. Compare their limits on the deal pages above.']] },
    cloud: { title: n => `Free GPU & Free Cloud Credits: AWS, Google Cloud, Azure (${Y}) · DevDeals`, h1: 'Free GPU & cloud credits',
      blurb: 'Free GPU hours and cloud credits: Google Cloud $300, Azure $200, AWS, Modal and GPU notebooks.',
      intro: 'Free cloud credits and free GPU access for AI work: the Google Cloud $300 trial, Azure free credits, AWS credits, Modal\'s monthly credit and free GPU notebooks. Each deal page shows the amount, how long it lasts and whether a card is needed.',
      faq: [['How do I get free AWS credits?', 'New accounts get the AWS Free Tier, startups can apply to AWS Activate for up to $100K, and students can use AWS Educate. All are listed here.'],
        ['Where can I get a free GPU?', 'Google Colab, Kaggle, Hugging Face ZeroGPU and Paperspace offer free GPU time, and Modal gives $30 of compute every month.']] },
    stack: { title: n => `Free Hosting & Free Database Hosting (${Y}): ${n} free tiers · DevDeals`, h1: 'Free hosting & databases',
      blurb: 'Free tiers to host, store, email and ship your app: web hosting, Postgres, Redis, email APIs and more.',
      intro: 'Free hosting for developers: static and full-stack hosting, free Postgres and database hosting, vector databases, email APIs and storage, each with its free-tier limits. Plus a 20% Hostinger coupon (code DEVDEALS) if you want paid hosting.',
      faq: [['Where can I host a website for free?', 'Cloudflare Pages, Vercel, Netlify and GitHub Pages host static and full-stack sites for free. See the list above for limits.'],
        ['Is there free Postgres hosting?', 'Yes. Neon, Supabase, Aiven and others have free Postgres tiers. Each deal page lists storage and compute limits.']] },
    server: { title: n => `Free VPS Servers & Free Server Hosting (${Y}): ${n} options · DevDeals`, h1: 'Free VPS & free servers',
      blurb: 'Free VPS, dev boxes, containers and bot or game servers: what you get, the catch, and whether a card is needed.',
      intro: 'Free VPS servers and free server hosting you can actually use: Oracle Cloud Always Free, free container hosts, dev boxes and bot or game servers. Every deal page shows the CPU, RAM and storage, the catch, and whether you need a credit card.',
      faq: [['Is there a truly free VPS?', 'Yes. Oracle Cloud Always Free is the best known, and several hosts offer free containers or small VMs. Most ask for a card to verify identity.'],
        ['Can I get a free VPS without a credit card?', 'A few hosts do. Look for the "No card needed" tag on the deals above.']] },
    student: { title: n => `Free Stuff for Students (${Y}): ${n} student developer deals · DevDeals`, h1: 'Free stuff for students',
      blurb: 'Student developer deals: the GitHub Student Developer Pack, JetBrains, Azure for Students, Copilot, Notion and more.',
      intro: 'Free software and student discounts for people who code: the GitHub Student Developer Pack, GitHub Copilot for students, the free JetBrains student license, free AI tools for students, Azure for Students ($100, no card), GitHub Copilot Pro, Notion, Figma, cloud credits and AI Pro plans. Verify once with your school email and claim the rest.',
      faq: [['What is in the GitHub Student Developer Pack?', 'Free domains, cloud credit, IDEs, courses and Pro plans from dozens of partners. Apply at education.github.com with your school email or student ID.'],
        ['Is JetBrains free for students?', 'Yes. Verified students get every JetBrains IDE free for a year, renewable while you study.'],
        ['Which software has a student discount?', 'Hundreds of tools here have one, from LinkedIn Learning and Squarespace to Figma and Notion. Search for the tool by name to see the price and how you verify.'],
        ['What AI tools are free for students?', 'GitHub Copilot Pro, Gemini, Perplexity and several AI coding tools have free student plans. Filter the list above for AI.']] },
    startup: { title: n => `Startup Credits & Perks (${Y}): ${n} programs, how to apply · DevDeals`, h1: 'Startup credits & perks',
      blurb: 'Free credits and discounts for startups: AWS, Google Cloud, Azure, AI APIs, databases, analytics, CRM and support tools.',
      intro: `Startup credits and perks in one list: AWS credits for startups, Google Cloud and Azure startup credits, OpenAI and Claude programs, plus HubSpot for Startups, Notion for Startups, Stripe, MongoDB, Intercom, Retool and many more. Each page shows the amount, who qualifies (funding, age, team size) and where to apply. Many programs accept bootstrapped teams; the page says when you need an investor or accelerator.`,
      faq: [['How do I get AWS credits for a startup?', 'Apply to AWS Activate. Self-funded startups can apply directly with an AWS Builder ID for a smaller Founders package. Larger amounts need the Organization ID of an accelerator, investor or other Activate Provider.'],
        ['Which startup programs accept bootstrapped companies?', 'Several do, including Langfuse, Retool, Prisma and Cartesia. Cloudflare and Neon also have tracks for self-funded startups. Check the rules on each deal page.'],
        ['Which startup programs give free AI credits?', 'Deepgram, LiveKit, E2B, Exa, OpenRouter, Alibaba Cloud and ElevenLabs all have programs for AI startups, and the big clouds let you spend credits on AI models.'],
        ['Can I join more than one startup program?', 'Yes. Most programs are separate, so you can apply to several. Some do exclude each other: Kiro, for example, does not accept startups with active AWS Activate credits.'],
        ['What do startup programs ask for?', 'Usually a company website, a work email, your founding date, the total you have raised and the name of your investor or accelerator if you have one.']] },
    tools: { title: n => `Free Developer Tools (${Y}): ${n} free tiers for CI, testing & monitoring · DevDeals`, h1: 'Free developer tools',
      blurb: 'Free developer tools with real free plans: CI/CD, testing, uptime monitoring, error tracking, auth and security.',
      intro: 'Free developer tools for building and running software: free CI/CD minutes, uptime monitoring, error tracking, log management, authentication, code review, security scanning and testing. Each page shows what the free plan includes and links to the official site. One-time purchase tools are here too.',
      faq: [['What are the best free developer tools?', 'It depends on the job. Popular free plans include GitHub and GitLab for code, CircleCI for CI/CD, Sentry for errors, Checkly for monitoring and Pulumi for infrastructure.'],
        ['Is there free uptime monitoring?', 'Yes. Several uptime monitoring services in this list have a free plan. Use the filter box and type "uptime" or "monitoring".'],
        ['Is there a free auth provider?', 'Yes. Descope, ZITADEL Cloud and Okta are among the login services here with a free plan or free developer access.'],
        ['Can I use these free plans for a commercial project?', 'Often, but not always. Read the terms on the official site before you launch.']] },
    apis: { title: n => `Free APIs (${Y}): list of ${n} free public APIs for developers · DevDeals`, h1: 'Free APIs for developers',
      blurb: 'A free API list: weather, currency, stock, SMS, geolocation, email validation, screenshots, scraping and data APIs.',
      intro: 'A list of free APIs and free public APIs for your next project: free weather APIs, currency and stock data, SMS and phone checks, IP geolocation, email validation, screenshots, PDF, search and web scraping. Each page says what the free plan includes and links to the official docs.',
      faq: [['Where can I find free public APIs?', 'In the list on this page. Every API here has a free plan or free access. Type a topic such as weather, currency or email in the filter box to narrow it down.'],
        ['Is there a free weather API?', 'Yes. Type "weather" in the filter box to see the weather APIs with a free plan, then open a page for the details.'],
        ['Do free APIs need an API key?', 'Most do. You sign up, copy a key from the dashboard and send it with each request. A few public APIs work without one.'],
        ['What happens when I pass the free limit?', 'Requests usually fail until the limit resets, or you move to a paid plan. Check the provider\'s pricing page before you depend on it.']] },
    work: { title: n => `Free Productivity Tools & Project Management Software (${Y}): ${n} picks · DevDeals`, h1: 'Free productivity tools',
      blurb: 'Free project management software, docs, notes, design, forms, chat and meeting tools for developers and small teams.',
      intro: 'Free productivity tools for developers and small teams: free project management software, issue trackers, documentation, notes, diagrams, forms, team chat, meeting notes and design tools. Each page shows what is in the free plan.',
      faq: [['What is the best free project management software?', 'ClickUp, Asana and Plane all have free plans. Plane is open source, so you can also host it yourself. Compare the limits on each page.'],
        ['Are these productivity tools really free?', 'Each has a free plan, a free trial or free credit, and the page says which one. Paid plans usually add more users, storage or history.'],
        ['Which free tools are good for documentation?', 'GitBook has a free plan and works well for product docs. Type "docs" in the filter box to see others.']] },
    perk: { title: n => `Developer Discounts & Promo Codes (${Y}): ${n} deals and programs · DevDeals`, h1: 'Developer discounts & perks',
      blurb: 'Promo codes, seasonal sales, open source programs and research grants for developers.',
      intro: 'Developer discounts, promo codes and programs: seasonal sales with codes and end dates, free plans for open source maintainers, and credits for researchers, teachers and nonprofits. Every offer links to the official page.',
      faq: [['What free software can open source maintainers get?', 'Codex for Open Source, Claude for Open Source, Sentry, GitLab Ultimate, CircleCI, Docker Team, 1Password Teams and hosting from Vercel and Netlify. See the open source programs page.'],
        ['Are the promo codes tested?', 'Each code was read on the seller\'s own page on the date shown. Codes are not tested at checkout, so check the total before you pay.'],
        ['Are there API credits for researchers?', 'Yes. OpenAI, Anthropic, Lambda and Nebius have research programs, and each has its own rules.']] },
  };
  const ldFaq = faq => ({ '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
  const hreflang = topic => (topic ? alternates(topic).map(([l, u]) => `<link rel="alternate" hreflang="${l}" href="${SITE}/${u}/">\n`).join('') + `<link rel="alternate" hreflang="x-default" href="${SITE}/${TOPICS[topic].en}/">\n` : '');
  const langLinks = slug => { const t = topicOfEnglish(slug); return t ? `<p class="xp-seo-intro">Also in: ${i18nPages.filter(p => p.topic === t).map(p => `<a href="/${p.slug}/" hreflang="${p.lang}" lang="${p.lang}">${p.t.name}</a>`).join(', ')}</p>` : ''; };
  const WHERE = ['Can I use these offers outside the United States?', 'Often, yes. DevDeals is open to everyone, and many providers accept sign-ups from most countries. Each provider sets its own country rules, so check the official page before you sign up. When we know an offer is limited to one country, its page says so.'];
  const cardWord = d => (d.kind === 'discount' ? 'Paid offer' : d.card === false ? 'No' : d.card === true ? 'Yes' : 'Check the provider');
  const cmpTable = (rows, cap) => `<div class="cmp"><table><caption>${esc(cap)}</caption><thead><tr><th scope="col">Offer</th><th scope="col">Value</th><th scope="col">What you get</th><th scope="col">Card needed</th></tr></thead><tbody>${rows.map(d => `<tr><th scope="row"><a href="/${d.slug}">${esc(d.name)}</a></th><td>${esc([d.value, d.valueNote].filter(Boolean).join(' '))}</td><td>${esc(d.pitch)}</td><td>${cardWord(d)}</td></tr>`).join('')}</tbody></table></div>`;
  const seoBlock = (label, list, s) => `
  <section class="xp-seo" aria-labelledby="xp-seo-h">
    <h2 id="xp-seo-h">${esc(label)}</h2>
    <p class="xp-seo-intro">${esc(s.intro)}</p>
    ${list.length > 5 ? cmpTable(list.slice(0, 15), `Top ${Math.min(15, list.length)} compared`) : ''}
    <ul class="xp-seo-list">${list.map(d => `<li><a href="/${d.slug}">${esc(d.name)}</a> <span>${esc([d.value, d.valueNote].filter(Boolean).join(' '))}</span></li>`).join('')}</ul>
    ${s.faq ? `<h2>Questions</h2><div class="dp-faq">${s.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>` : ''}
  </section>`;
  const pageLd = (slug, name, list, s) => ({ '@context': 'https://schema.org', '@graph': [
    { '@type': 'CollectionPage', name, url: `${SITE}/${slug}/`, isPartOf: { '@id': `${SITE}/#site` },
      mainEntity: { '@type': 'ItemList', numberOfItems: list.length, itemListElement: list.slice(0, 100).map((d, i) => ({ '@type': 'ListItem', position: i + 1, name: d.name, url: `${SITE}/${d.slug}` })) } },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'DevDeals', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name, item: `${SITE}/${slug}/` }] },
    ...(s.faq ? [ldFaq(s.faq)] : [])] });
  const sortForList = arr => [...arr].sort((a, b) => (b.hot ? 1 : 0) - (a.hot ? 1 : 0) || (b.usd || 0) - (a.usd || 0));

  const cats = [{ id: 'all', slug: 'store', label: 'All deals', blurb: 'Everything we track.' }, ...data.cats];
  const count = id => (id === 'all' ? data.deals.length : data.deals.filter(d => d.cat === id).length);
  let n = 0;
  const catPages = [];
  for (const c of cats) {
    if (c.id === 'all') continue;
    const copy = COPY[c.id] || { h1: esc(c.label), lede: esc(c.blurb) };
    const label = c.id === 'all' ? 'Store' : c.label;
    const s = SEO[c.id];
    const title = s ? s.title(count(c.id)) : `${c.label}: ${count(c.id)} free developer deals · DevDeals`;
    const desc = `${(s ? s.blurb : copy.lede.replace(/<[^>]+>/g, ''))} ${count(c.id)} deals, checked ${data.updated}.`.slice(0, 300);
    const list = sortForList(data.deals.filter(d => d.cat === c.id));
    const ss = s ? { ...s, faq: [...(s.faq || []), WHERE] } : { intro: c.blurb };
    catPages.push([c.slug, title, desc, c, { h1: s?.h1, blurb: s?.blurb, seo: seoBlock(`All ${list.length} ${c.label.toLowerCase()} deals`, list, ss) + langLinks(c.slug), ld: pageLd(c.slug, s?.h1 || c.label, list, ss) }]);
  }

  // /explore/: sidebar + compact grid over every deal (app.js runs it in explore mode)
  const footless = tail.slice(tail.indexOf('</footer>') + '</footer>'.length);
  const ICO = p => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const xTitle = `Explore all ${count('all')} developer deals · DevDeals`;
  const xDesc = `Browse every free tier, credit grant, open model, free server and student offer in DevDeals by category. ${count('all')} deals, checked ${data.updated}.`;
  const xpPage = (slug, xTitle, xDesc, current, c = null, x = {}) => `<!doctype html>
<html lang="en" class="xp-html">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(xTitle)}</title>
<meta name="description" content="${esc(xDesc)}">
<meta name="theme-color" content="#F2F1EE">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(xTitle)}">
<meta property="og:description" content="${esc(xDesc)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@wojakthedev">
<meta property="og:site_name" content="DevDeals">
<meta property="og:image" content="https://devdeals.site/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="DevDeals: free AI credits, open models and dev perks in one store">
<meta name="twitter:image" content="https://devdeals.site/og-image.png">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<link rel="canonical" href="${SITE}/${x.canon || slug}/">
${hreflang(topicOfEnglish(slug))}<meta property="og:url" content="${SITE}/${slug}/">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-96.png" type="image/png" sizes="96x96">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&family=Inter+Tight:wght@400;500;600;700;800&display=swap">
<link rel="stylesheet" href="/css/glass.css">
<script>window.DD_SITE = 'glass';</script>
<script src="/data/deals.js" defer></script>
<script src="/js/core.js" defer></script>
<script src="/js/app.js" defer></script>
<script src="/js/gate.js" defer></script>
${x.ld ? `<script type="application/ld+json">${JSON.stringify(x.ld).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body class="is-explore" data-page-cat="all" data-explore data-xp-cat="${c ? c.id : 'all'}"${x.tag ? ` data-xp-tag="${esc(x.tag)}"` : ''}>
<a class="skip" href="#store">Skip to the deals</a>

${bg}
${header.replace(`href="/${current}/"`, `href="/${current}/" aria-current="page"`)}
<div class="xp">
  <aside class="xp-side" aria-label="Deal categories">
    <button type="button" class="xp-burger" data-action="xp-menu" aria-label="Show categories">${ICO('<path d="M4 7h16M4 12h16M4 17h16"/>')}<span>Categories</span></button>
    <p class="xp-label">Categories</p>
    <div class="xp-cats" data-cats></div>
    <p class="xp-side-foot">Checked <span data-stat="updated"></span> · <a href="https://github.com/wojakthedev" target="_blank" rel="noopener">GitHub</a> · <a href="https://x.com/wojakthedev" target="_blank" rel="noopener">X</a> @wojakthedev</p>
  </aside>

  <main class="xp-main" id="store">
    <nav class="xp-crumbs" aria-label="Breadcrumb"><a href="/">DevDeals</a><span aria-hidden="true">/</span><b data-xp-crumb>${c ? esc(c.label) : 'All deals'}</b></nav>
    <header class="xp-head">
      <span class="xp-head-ico" data-xp-ico aria-hidden="true"></span>
      <div>
        <h1 data-xp-title>${esc(x.h1 || (c ? c.label : 'All deals'))}</h1>
        <p><span data-xp-blurb>${esc(x.blurb || (c ? c.blurb : 'Every deal in DevDeals.'))}</span> · <span data-xp-n>${x.n ?? count(c ? c.id : 'all')} listed</span></p>
      </div>
    </header>
    <div class="xp-bar">
      <label class="xp-filter">${ICO('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>')}<input type="search" placeholder="Filter all deals…" data-store-q aria-label="Filter deals"></label>
      <div class="xp-seg" role="group" aria-label="Deal type" data-kind-tabs></div>
    </div>
    <div class="xp-bar xp-bar2">
      <span class="xp-bar-h">${ICO('<path d="M4 6h16M7 12h10M10 18h4"/>')}Refine</span>
      <label class="xp-toggle"><input type="checkbox" data-store-nocard><span>No card needed</span></label>
      <label class="xp-sort"><span>Sort</span>
        <select data-store-sort aria-label="Sort deals">
          <option value="hot">Hot first</option>
          <option value="value">Biggest value</option>
          <option value="new">Newest</option>
          <option value="ending">Ending soon</option>
          <option value="az">A to Z</option>
        </select>
      </label>
      <span class="xp-count" data-store-count></span>
    </div>
    <div class="xp-grid" data-grid aria-live="polite"></div>
    <div class="more-wrap"><button type="button" class="xp-more" data-more hidden>Show more</button></div>
${c && c.id === 'student' && !x.tag ? STUDENT_EXTRA : ''}
${x.seo || ''}
  </main>
</div>
${footless}</body>
</html>
`;
  // The store page carries its own readable text: every category with its best offers.
  const storeTop = data.cats.map(c => ({ c, l: sortForList(data.deals.filter(d => d.cat === c.id)) })).filter(x => x.l.length);
  const storeFaq = [['What can I find in the store?', `${data.deals.length} offers in ${data.cats.length} categories: ${data.cats.map(c => c.label).join(', ')}.`],
    ['Do I need an account?', 'No. Browse and filter everything for free. You sign up only with the provider whose offer you want.'],
    ['Which deals need no credit card?', `${data.deals.filter(d => d.card === false).length} offers are marked "No card needed". Turn on that filter to see only those.`], WHERE];
  const storeSeo = `
  <section class="xp-seo" aria-labelledby="xp-seo-h">
    <h2 id="xp-seo-h">Developer deals by category</h2>
    <p class="xp-seo-intro">The full DevDeals catalogue: free plans, credits, trials, open models and discounts for developers and students around the world.</p>
    ${storeTop.map(({ c, l }) => `<h2><a href="/${c.slug}/">${esc(c.label)}</a> (${l.length})</h2><ul class="xp-seo-list">${l.slice(0, 9).map(d => `<li><a href="/${d.slug}">${esc(d.name)}</a> <span>${esc([d.value, d.valueNote].filter(Boolean).join(' '))}</span></li>`).join('')}</ul>`).join('\n    ')}
    <h2>Questions</h2><div class="dp-faq">${storeFaq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
  </section>`;
  const pages = [
    // /explore/ and /store/ hold the same deals, so search engines get one address for both.
    ['explore', xTitle, xDesc, null, { canon: 'store' }],
    ['store', `The DevDeals store: all ${count('all')} free developer deals`, `Every free tier, credit grant, open model and perk we track, on one shelf. ${count('all')} deals, checked ${data.updated}.`, null, { seo: storeSeo, ld: pageLd('store', 'DevDeals store', storeTop.flatMap(x => x.l.slice(0, 9)), { faq: storeFaq }) }],
  ];
  {
    const list = sortForList(data.deals.filter(d => (d.tags || []).includes('uncensored')));
    const openCat = data.cats.find(c => c.id === 'open');
    if (list.length && openCat) {
      const s = { intro: `Free uncensored AI models and uncensored LLMs you can use right now: abliterated and Heretic builds of DeepSeek, GLM, Qwen, Gemma and Hermes, plus hosted uncensored chat and APIs. Each page shows the free ways to use the model and how to run it locally. Uncensored models answer without the usual refusals, so check each host's terms and use them responsibly.`,
        faq: [['What is an uncensored AI model?', 'A model whose refusal behaviour has been removed or reduced, usually by fine-tuning or "abliteration" of an open-weight model, so it answers prompts a standard model would decline.'],
          ['Are there free uncensored AI models?', `Yes. DevDeals lists ${list.length} free uncensored models: open weights you can download and run locally, plus hosts with free uncensored chat or API access.`],
          ['What is the best uncensored LLM?', 'Uncensored builds of DeepSeek V4.1 Flash, GLM-5.3 and Qwen3.8-27B are the strongest right now. Gemma 4 31B Heretic and Dolphin Mistral 24B Venice are good picks for a single GPU.'],
          ['How do I run an uncensored model locally?', 'Install LM Studio or Ollama, download a GGUF build of the model from Hugging Face, and pick a quant that fits your memory: about 0.6 GB per billion parameters at Q4.']] };
      catPages.push(['uncensored-ai-models', `Uncensored AI Models: ${list.length} free uncensored LLMs (${Y}) · DevDeals`,
        `${list.length} free uncensored AI models: abliterated and uncensored DeepSeek, GLM, Qwen, Gemma, Hermes and Venice, with free hosts and how to run each one locally.`,
        openCat, { tag: 'uncensored', n: list.length, h1: 'Uncensored AI models', blurb: 'Free uncensored and abliterated LLMs, with free hosts and how to run each one.',
          seo: seoBlock(`All ${list.length} free uncensored AI models`, list, s), ld: pageLd('uncensored-ai-models', 'Uncensored AI models', list, s) }]);
    }
  }
  // /christmas-deals/: holiday and year-end offers, soonest deadline first. Ended ones drop out on the next build.
  {
    const now = new Date().toISOString().slice(0, 10);
    const day = iso => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    const list = data.deals.filter(d => (d.tags || []).includes('christmas') && !(d.expires && d.expires < now))
      .sort((a, b) => (b.hot ? 1 : 0) - (a.hot ? 1 : 0) || (a.expires || '9999').localeCompare(b.expires || '9999'));
    const perkCat = data.cats.find(c => c.id === 'perk');
    if (list.length && perkCat) {
      const pick = t => list.filter(d => d.tags.includes(t));
      const names = arr => arr.map(d => d.name).join('; ');
      const codes = list.filter(d => d.code);
      const late = list.filter(d => d.expires && d.expires >= '2027-01-01');
      const shown = list.map(d => ({ ...d, valueNote: [d.valueNote, d.expires ? `ends ${day(d.expires)}` : 'no end date given'].filter(Boolean).join(' · ') }));
      const s = { intro: `${list.length} Christmas and year-end deals for developers in 2026: AI tools, VPS and hosting, courses, starter kits, WordPress plugins and Mac apps. Each offer, code and end date was read on the seller's own page, and every link goes to the seller.`,
        faq: [
          ['What are the best Christmas deals for developers in 2026?', `${names(list.filter(d => d.hot))}.`],
          ['Which Christmas promo codes work for developer tools?', `${codes.map(d => `${d.brand}: ${d.code}`).join('; ')}. Each deal page explains what the code covers.`],
          ['Are there Christmas VPS and hosting deals?', `Yes. ${names(pick('hosting'))}.`],
          ['Are there Christmas deals on AI tools and APIs?', `Yes. ${names(list.filter(d => d.tags.some(t => ['llm', 'ai', 'gpu'].includes(t))))}.`],
          ['Which deals run into January 2027?', `${late.map(d => `${d.name} (${day(d.expires)})`).join('; ')}.`],
        ].filter(([, a]) => a.replace(/^Yes\. /, '').length > 3) };
      catPages.push(['christmas-deals', `Christmas Deals for Developers 2026: ${list.length} Sales & Codes · DevDeals`,
        `${list.length} Christmas 2026 deals for developers: AI tools, VPS hosting, courses, SaaS kits and Mac apps, with promo codes and end dates from each seller's own page.`,
        perkCat, { tag: 'christmas', n: list.length, h1: 'Christmas deals for developers', blurb: 'Holiday and year-end sales on AI tools, hosting, courses and apps, with codes and end dates.',
          seo: seoBlock(`All ${list.length} Christmas deals for developers`, shown, s), ld: pageLd('christmas-deals', 'Christmas deals for developers', list, s) }]);
    }
  }
  // Topic pages built from a tag: country pages, open source programs and one-time purchases.
  for (const T of [
    { slug: 'free-ai-api-no-credit-card', tag: 'api-no-card', cat: 'ai-api', only: () => true, h1: 'Free AI APIs with no credit card',
      title: n => `Free AI API, No Credit Card (${Y}): ${n} options compared · DevDeals`,
      blurb: 'AI and LLM APIs you can start using without adding a payment card, with the free limit of each one.',
      intro: 'You can use an AI API for free without a credit card. The Gemini API free tier, GroqCloud, OpenRouter $0 models, NVIDIA NIM, Cloudflare Workers AI and the Cohere trial key all let you start with an account only, and Pollinations and OVHcloud AI Endpoints work without a key. The table shows what each one gives you.',
      faq: l => [['Which AI API is free without a credit card?', l.slice(0, 10).map(d => d.name).join('; ') + `. This page lists ${l.length} in total.`],
        ['Can I use an AI API without any API key?', 'Yes, for light use. Pollinations and the anonymous tier of OVHcloud AI Endpoints both work without a key, with rate limits.'],
        ['Which free tiers give a fixed amount?', l.filter(d => /\d/.test(d.value) && !/^\$/.test(d.value)).slice(0, 10).map(d => `${d.name}: ${d.value} ${d.valueNote || ''}`.trim()).join('; ') + '.'],
        ['Will I be charged if I pass the limit?', 'Without a card on file there is normally nothing to charge, so requests fail until the limit resets. Read the provider\'s billing page before you add a card.']] },
    { slug: 'free-hosting-no-credit-card', tag: 'hosting-no-card', cat: 'stack', only: () => true, h1: 'Free hosting with no credit card',
      title: n => `Free Hosting, No Credit Card (${Y}): ${n} plans compared · DevDeals`,
      blurb: 'Free hosting, database and backend plans you can start without a payment card.',
      intro: 'You can host a project for free without a credit card. For websites, start with Cloudflare Workers & Pages, Vercel Hobby or Netlify Free. For a database, look at Supabase, Neon, Turso or a MongoDB Atlas M0 cluster. The table shows what each free plan includes.',
      faq: l => [['Where can I host a website for free without a credit card?', 'Cloudflare Workers & Pages, Vercel Hobby and Netlify Free all let you deploy without a card. Vercel Hobby is for personal, non-commercial projects.'],
        ['Is there a free database without a credit card?', 'Yes. Supabase, Neon, Turso and MongoDB Atlas M0 all have free plans you can start without a card.'],
        ['Which plans are on this list?', l.map(d => d.name).join('; ') + '.'],
        ['What about free servers and VPS?', 'See the free servers page. Many free virtual machines from large clouds ask for a card to verify you.']] },
    { slug: 'startup-programs-for-bootstrapped-startups', tag: 'bootstrapped', cat: 'startup', only: () => true, h1: 'Startup programs for bootstrapped startups',
      title: n => `Startup Credits Without VC Funding (${Y}): ${n} programs · DevDeals`,
      blurb: 'Startup credit programs whose own pages say you can apply without an investor or accelerator.',
      intro: 'You do not need venture capital to get startup credits. These programs say on their own pages that bootstrapped or self-funded companies can apply. Amounts and rules differ, so open each page before you apply.',
      faq: l => [['Which startup programs accept bootstrapped startups?', l.map(d => `${d.name} (${[d.value, d.valueNote].filter(Boolean).join(' ')})`).join('; ') + '.'],
        ['Can I get AWS credits without an investor?', 'Yes. AWS Activate has a smaller package for self-funded founders. Larger amounts need a code from an accelerator, investor or other Activate Provider.'],
        ['What should I prepare before applying?', 'A working website, a work email on your own domain, your company\'s founding date and a short description of what you are building.']] },
    { slug: 'student-discounts-worldwide', tag: 'worldwide', cat: 'student', only: () => true, h1: 'Student discounts that work worldwide',
      title: n => `Student Discounts Worldwide (${Y}): ${n} offers beyond the US`,
      blurb: 'Student discounts and free software listed as open to students worldwide, not only in the US.',
      intro: 'Student offers listed as available worldwide: AI tools, developer software, courses, design apps and cloud credits. Use this list if you study outside the United States, for example in India, Brazil, Indonesia, Nigeria, Pakistan, Germany or Mexico. You still need to prove you are a student, and a provider can leave out some countries, so check its page first.',
      faq: l => [['Which student discounts work outside the US?', l.slice(0, 12).map(d => d.name).join('; ') + '. All of them are listed as worldwide.'],
        ['What if my university email does not end in .edu?', 'Many programs accept other academic domains, such as .ac.uk, .ac.in or .edu.br. If yours is not recognized, look for an option to upload a student ID or an enrollment letter.'],
        ['How do companies check that I am a student?', 'Usually with a school email, or through SheerID, UNiDAYS, Student Beans or GitHub Education.'],
        ['Does worldwide mean every country?', 'Not always. Sanctions, payment methods and local rules can exclude some places. The official page has the final word.']] },
    { slug: 'student-discounts-india', tag: 'india', cat: 'student', only: () => true, h1: 'Student discounts in India',
      title: n => `Student Discounts in India (${Y}): ${n} offers for Indian students`,
      blurb: 'Student offers made for India: AI plans, flights, trains, shopping, food and days out.',
      intro: 'Student offers listed for India, from AI plans and design software to flights, trains, shopping, cinemas and restaurants. Most ask for a college ID or a college email. For developer tools that also work in India, see the worldwide student list.',
      faq: l => [['Which companies give student discounts in India?', l.map(d => `${d.name} (${[d.value, d.valueNote].filter(Boolean).join(' ')})`).join('; ') + '.'],
        ['What proof do I need?', 'Usually a valid college ID card or a college email address. Airlines often check the ID at the airport, so carry it with you.'],
        ['Can Indian students get the GitHub Student Developer Pack?', 'Yes. GitHub Education accepts students from India with a school email or proof of enrollment.']] },
    { slug: 'open-source-programs', tag: 'open-source', cat: 'perk', only: d => d.cat === 'perk', h1: 'Free software for open source projects',
      title: n => `Free Software for Open Source Projects (${Y}): ${n} programs · DevDeals`,
      blurb: 'Programs that give open source maintainers free AI plans, hosting, CI, monitoring and security tools.',
      intro: 'Programs for open source maintainers: free ChatGPT Pro, Claude and Grok plans, hosting from Vercel, Netlify and Heroku, CI from CircleCI, error tracking from Sentry, and team plans from GitLab, Docker and 1Password. Most need a public repository, an approved license and recent activity.',
      faq: l => [['What can open source maintainers get for free?', l.slice(0, 12).map(d => d.name).join('; ') + '.'],
        ['Does my project need to be popular?', 'It depends. AI plans such as Codex for Open Source look for widely used projects or core maintainers. Tools such as Sentry, CircleCI and 1Password mainly check your license and activity.'],
        ['Which license do I need?', 'Most programs ask for a license approved by the Open Source Initiative, such as MIT or Apache 2.0.']] },
    { slug: 'new-year-deals', tag: 'new-year-sale', cat: 'perk', only: () => true, h1: 'New Year deals for developers 2027',
      title: n => `New Year Deals for Developers 2027: ${n} Sales & Codes · DevDeals`,
      blurb: 'New Year 2027 sales on hosting, VPS, AI tools, WordPress plugins and Mac apps, with codes and end dates.',
      intro: 'New Year deals for developers that are still open on December 31, 2026 or later: VPS and hosting, AI tools, GPUs, starter kits, WordPress plugins and Mac apps. Codes and end dates were read on each seller\'s own page, and ended offers drop off this list.',
      faq: l => { const day = iso => new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
        const by = t => l.filter(d => d.tags.includes(t)).map(d => d.name).join('; ');
        return [['Which New Year promo codes work for developer tools?', l.filter(d => d.code).map(d => `${d.brand}: ${d.code}`).join('; ') + '.'],
          ['Which New Year deals last the longest?', l.filter(d => d.expires).sort((a, b) => b.expires.localeCompare(a.expires)).slice(0, 8).map(d => `${d.name} (until ${day(d.expires)})`).join('; ') + '.'],
          ['Are there New Year VPS and hosting deals?', `Yes. ${by('hosting')}.`],
          ['Which New Year deals are one-time payments?', `${by('lifetime')}.`],
          ['Which deals end on December 31, 2026?', l.filter(d => d.expires === '2026-12-31').map(d => d.name).join('; ') + '.']].filter(([, a]) => a.replace(/^Yes\. /, '').length > 3); } },
    { slug: 'lifetime-deals', tag: 'lifetime', cat: 'tools', only: () => true, h1: 'Lifetime software deals for developers',
      title: n => `Lifetime Software Deals for Developers (${Y}): ${n} one-time prices · DevDeals`,
      blurb: 'Developer tools you pay for once: APIs, email, UI kits, monitoring and AI agents.',
      intro: 'Lifetime software deals for developers: pay once instead of every month. This list covers web scraping and email APIs, UI kits, uptime monitoring, app builders and agent tools. Prices were read on the store page on the date shown and can change without notice.',
      faq: l => [['What is a lifetime software deal?', 'You pay once and keep access to the plan you bought. It lasts as long as the product does, so look at who makes it before you buy.'],
        ['Can I get a refund?', 'The AppSumo pages in this list state refunds for up to 60 days.'],
        ['Which lifetime deals are listed now?', l.map(d => `${d.brand} (${d.value})`).join('; ') + '.']] },
  ]) {
    const today = new Date().toISOString().slice(0, 10);
    const list = sortForList(data.deals.filter(d => (d.tags || []).includes(T.tag) && T.only(d) && !(d.expires && d.expires < today)));
    const c = data.cats.find(x => x.id === T.cat);
    if (!list.length || !c) continue;
    const s = { intro: T.intro, faq: T.faq(list) };
    catPages.push([T.slug, T.title(list.length), `${T.blurb} ${list.length} offers, each linked to the official page.`, c,
      { tag: T.tag, n: list.length, h1: T.h1, blurb: T.blurb, seo: seoBlock(T.h1, list, s), ld: pageLd(T.slug, T.h1, list, s) }]);
  }
  for (const [slug, t, dsc, c, x] of [...pages, ...catPages]) {
    await mkdir(path.join(pub, slug), { recursive: true });
    await writeFile(path.join(pub, slug, 'index.html'), xpPage(slug, t, dsc, slug, c, x));
  }

  /* ---------- one static page per deal: devdeals.site/<slug> ---------- */
  // Cloudflare Pages serves /<slug>.html at /<slug>, so the URL stays clean.
  for (const f of await readdir(pub)) {
    if (f.endsWith('.html') && f !== 'index.html' && f !== '404.html') await rm(path.join(pub, f));
  }
  const hex = c => (/^#[0-9a-f]{3,8}$/i.test(c || '') ? c : '#8B7CF6');
  const vars = d => `--c1:${hex(d.color)};--c2:${hex(d.color2 || d.color)}`;
  const catOf = id => data.cats.find(c => c.id === id) || { label: '', slug: 'store' };
  const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
  const safe = u => (/^https?:\/\//i.test(u || '') ? u : '#');
  const fmt = iso => { const t = Date.parse(iso); return isFinite(t) ? new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : ''; };
  const icon = (d, size, cls = 'dd-ico') => {
    const p = d.icon && data.icons && data.icons[d.icon];
    if (p) return `<svg class="${cls}" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false"><path fill="currentColor" d="${p}"/></svg>`;
    if (d.logo) return `<img class="${cls} dd-logo" src="${esc(d.logo)}" width="${size}" height="${size}" alt="" decoding="async">`;
    return `<span class="${cls} dd-mono" aria-hidden="true">${esc(d.mono || d.brand.slice(0, 2))}</span>`;
  };
  const OUT = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M8 7h9v9"/></svg>';
  const PLUS = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
  const byCat = {};
  for (const d of data.deals) (byCat[d.cat] ||= []).push(d);
  const rank = d => (d.hot ? 2 : 0) + (d.premium ? 3 : 0) + Math.min(d.usd || 0, 100000) / 100000;
  for (const k in byCat) byCat[k].sort((a, b) => rank(b) - rank(a));

  // AEO: short, factual Q&A per deal, built only from the deal's own data
  const brandN = {}; for (const d of data.deals) brandN[d.brand] = (brandN[d.brand] || 0) + 1;
  const sent = x => { x = String(x || '').replace(/\s+/g, ' ').trim(); return x && !/[.!?)]$/.test(x) ? x + '.' : x; };
  // Country scope, only where the deal data states it.
  const where = d => {
    const p = d.perks || [], one = { 'US only': 'the United States', US: 'the United States', India: 'India', 'India only': 'India', UK: 'the United Kingdom', Canada: 'Canada', 'Bangladesh only': 'Bangladesh', 'Mexico only': 'Mexico', 'US, CA': 'the United States and Canada' };
    if (p.includes('Worldwide')) return 'It is listed as available worldwide. Some countries can still be excluded, so check the official page.';
    const k = p.find(x => one[x]); if (k) return `It is listed for ${one[k]}. In other countries, check the official page first.`;
    if (p.some(x => /^Limited Countries/.test(x))) return 'It is limited to certain countries. The official page has the current list.';
    return '';
  };
  const quickQA = d => {
    const host = hostOf(d.url), p = sent(d.pitch);
    const v = [d.value, d.valueNote].filter(Boolean).join(/^(off|free|in|for|per|to)\b/i.test(d.valueNote || '') ? ' ' : ', ');
    const q1 = d.kind === 'discount' ? `How much is the ${brandN[d.brand] === 1 ? d.brand : d.name} discount?`
      : brandN[d.brand] === 1 && !/\bfree\b/i.test(d.brand) ? `Is ${d.brand} free?`
      : /\bfree\b/i.test(d.name) ? `What does ${d.name} give you?` : `Is ${d.name} free?`;
    const a1 = ({
      free: `Yes. ${p}`,
      open: `Yes. The model is free to download and use under its license. ${p}`,
      credits: `Yes, it comes with free credit (${v}). ${p}`,
      trial: `Yes, as a free trial (${v}). ${p}`,
      program: `It's a program you sign up or apply for (${v}). ${p}`,
      discount: `${sent(v.charAt(0).toUpperCase() + v.slice(1))} ${p}`
    })[d.kind] || p;
    const qs = [d.qa || [q1, a1]];
    if (d.kind === 'discount') {}
    else if (d.card === false) qs.push([`Do I need a credit card for ${d.name}?`, `No. You can start without adding a credit card.`]);
    else if (d.card === true) qs.push([`Do I need a credit card for ${d.name}?`, `Yes. ${d.brand} asks for a payment card to claim it.`]);
    if ((d.steps || []).length) qs.push([`How do I get ${d.name}?`, d.steps.map((x, i) => `${i + 1}. ${sent(x)}`).join(' ') + (host ? ` Official site: ${host}.` : '')]);
    if ((d.perks || []).length) qs.push([`What do you get with ${d.name}?`, sent(d.perks.join(', '))]);
    const w = where(d); if (w) qs.push([`Where is ${d.name} available?`, w]);
    if (d.code) qs.push([`What is the ${d.brand} code?`, `Use code ${d.code}${host ? ` on ${host}` : ''}.`]);
    if (d.expires) qs.push([`When does ${d.name} end?`, `It is listed as ending ${fmt(d.expires)}.`]);
    return qs;
  };

  // Deals added after the last full check carry their own, later date.
  const checked = d => (d.added && d.added > data.updated ? d.added : data.updated);
  // Titles follow how people search: "X student discount", "X for startups", "X free plan", "X promo code".
  const offer = d => {
    const m = /^-(\d+%)$/.exec(d.value || '');
    if (m) return /up to/i.test(d.valueNote || '') ? `up to ${m[1]} off` : `${m[1]} off`;
    return /^(deal|apply|free|trial|card|discount)$/i.test(d.value || '') ? '' : [d.value, (d.valueNote || '').length <= 24 ? d.valueNote : ''].filter(Boolean).join(' ');
  };
  const dealTitle = d => {
    const n = d.name, o = offer(d), has = re => re.test(n), y = `(${Y})`;
    const add = (base, extra) => (extra && (base + ': ' + extra).length <= 65 ? `${base}: ${extra}` : base);
    let t;
    if (d.code && !n.includes(d.code)) t = add(`${n} Promo Code ${y}`, d.code);
    else if (d.cat === 'student') t = has(/student|educat|school|teacher|teen|academ|universit|campus|pack\b/i) ? add(`${n} ${y}`, o || (d.kind === 'free' ? 'Free' : ''))
      : d.kind === 'discount' ? add(`${n} Student Discount ${y}`, o) : add(`${n} for Students ${y}`, o || (d.kind === 'free' ? 'Free' : ''));
    else if (d.cat === 'startup') t = add(`${n} ${y}`, [o, 'How to Apply'].filter(Boolean).join(', '));
    else if (d.kind === 'free') t = /open source/i.test(d.valueNote || '') ? `${n}: Free & Open Source ${y}` : add(has(/free|\$0/i) ? `${n} ${y}` : has(/plan|tier|allowance/i) ? `${n} ${y}: Free` : `${n} Free Plan ${y}`, has(/plan|tier|allowance/i) ? '' : o || 'What You Get');
    else if (d.kind === 'credits') t = has(/credit|\$/i) ? `${n} ${y}` : /^[$€£]/.test(d.value) ? `${n}: ${d.value} Free Credits ${y}` : add(`${n} ${y}`, o);
    else if (d.kind === 'trial') t = has(/trial/i) ? `${n} ${y}` : `${n} Free Trial ${y}`;
    else t = add(`${n} ${y}`, has(/%|\$/) ? '' : o);
    return (t + ' · DevDeals').length <= 65 ? t + ' · DevDeals' : t;
  };
  const dealDesc = d => {
    const end = `Checked ${fmt(checked(d))}.`;
    const mid = d.cat === 'startup' ? 'Who qualifies and how to apply.' : d.cat === 'student' ? 'How to verify and claim it.' : 'What you get and how to claim it.';
    let out = pitchN[d.pitch] > 1 ? `${d.name}: ${sent(d.pitch)}` : sent(d.pitch);
    for (const x of [(d.perks || []).includes('Worldwide') ? 'Open worldwide.' : '', d.card === false ? 'No card needed.' : '', mid, end]) if (x && (out + ' ' + x).length <= 160) out += ' ' + x;
    return out;
  };
  const pitchN = {}; for (const d of data.deals) pitchN[d.pitch] = (pitchN[d.pitch] || 0) + 1;
  const byBrand = {}; for (const d of data.deals) (byBrand[d.brand] ||= []).push(d);
  const packDeals = data.deals.filter(d => d.cat === 'student' && /education\.github\.com\/pack/.test(d.url));
  // Similar offers: shared words weighted by how rare they are, inside the same category.
  const toks = d => [...new Set([...(d.perks || []), ...(d.tags || []), d.name, d.pitch].join(' ').toLowerCase().match(/[a-z][a-z0-9+.#-]{2,}/g) || [])].filter(w => !/^(free|the|and|for|with|your|you|plan|from|new|students?|all|tier|get|any|one|that|are|can|worldwide)$/.test(w));
  const tk = new Map(data.deals.map(d => [d.id, toks(d)])), df = {}, idx = {};
  for (const d of data.deals) for (const w of tk.get(d.id)) { df[w] = (df[w] || 0) + 1; (idx[d.cat + ' ' + w] ||= []).push(d); }
  const today0 = new Date().toISOString().slice(0, 10), live = d => !(d.expires && d.expires < today0);
  const similar = d => {
    const sc = new Map();
    for (const w of tk.get(d.id)) if (df[w] < 400) for (const x of idx[d.cat + ' ' + w]) if (x !== d && live(x)) sc.set(x, (sc.get(x) || 0) + Math.log(data.deals.length / df[w]));
    return [...sc].sort((a, b) => b[1] - a[1] || rank(b[0]) - rank(a[0])).map(x => x[0]);
  };
  // Six closest offers plus the next two in the category, so every page is linked from others.
  const relatedTo = d => {
    const all = byCat[d.cat] || [], i = all.indexOf(d), ring = [];
    for (let k = 1; k < all.length && ring.length < 2; k++) { const x = all[(i + k) % all.length]; if (live(x)) ring.push(x); }
    return [...new Set([...similar(d).filter(x => !ring.includes(x)).slice(0, 6), ...ring, ...all.filter(x => x !== d && live(x))])].slice(0, 8);
  };
  const factsHtml = d => {
    const rows = [['Offer', [d.value, d.valueNote].filter(Boolean).join(' ')], ['Type', (data.kinds && data.kinds[d.kind]) || ''], ['Credit card', d.kind === 'discount' ? 'Paid offer, you pay the reduced price' : d.card === false ? 'Not needed' : d.card === true ? 'Required' : 'Not stated, check the provider'],
      ['Available in', where(d) ? where(d).replace(/^It is (listed (as available|for) ?|limited to )/, '').replace(/^./, c => c.toUpperCase()) : ''], ['Code', d.code || ''], ['Ends', d.expires ? fmt(d.expires) : ''], ['Official site', hostOf(d.url)], ['Last checked', fmt(checked(d))]].filter(x => x[1]);
    return `<h2 class="dp-h">At a glance</h2><div class="cmp cmp-facts"><table><tbody>${rows.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${esc(b)}</td></tr>`).join('')}</tbody></table></div>`;
  };
  const compareHtml = d => { const l = similar(d).slice(0, 4); return l.length > 1 && d.kind !== 'open' ? `<h2 class="dp-h">${esc(d.name)} vs similar offers</h2>${cmpTable([d, ...l], `${d.name} next to ${l.length} similar offers on DevDeals`)}` : ''; };
  const restOf = d => { const a = String(d.details || '').trim(), b = String(d.pitch || '').trim().replace(/[.…!]+$/, ''); return b && a.toLowerCase().startsWith(b.toLowerCase()) ? a.slice(b.length).replace(/^[\s.…!,;:-]+/, '') : a; };
  const isPack = d => /student developer pack/i.test(d.name);
  const moreBlock = d => {
    const li = x => `<li><span><a href="/${x.slug}">${esc(x.name)}</a> (${esc([x.value, x.valueNote].filter(Boolean).join(' '))})</span></li>`;
    if (isPack(d)) return `<h2 class="dp-h">Offers in the pack on DevDeals</h2><ul class="dp-list">${packDeals.filter((x, i, a) => !isPack(x) && a.findIndex(y => y.brand === x.brand) === i).map(li).join('')}</ul>`;
    const same = byBrand[d.brand].filter(x => x.id !== d.id).slice(0, 6);
    return same.length ? `<h2 class="dp-h">More from ${esc(d.brand)}</h2><ul class="dp-list">${same.map(li).join('')}</ul>` : '';
  };
  const dealPage = d => {
    const xmas = (d.tags || []).includes('christmas');
    const c = catOf(d.cat);
    const kind = (data.kinds && data.kinds[d.kind]) || '';
    const value = [d.value, d.valueNote].filter(Boolean).join(' ');
    const unc = (d.tags || []).includes('uncensored');
    const title = d.seoTitle ? `${d.seoTitle} · DevDeals`
      : xmas ? `${d.name}${d.code ? `: code ${d.code}` : ''} (${d.tags.includes('new-year') ? 'New Year 2027' : 'Christmas 2026'})`
      : unc ? (/uncensored/i.test(d.name) ? `${d.name}: Free Model & How to Run It` : `${d.name}: Free Uncensored Model & How to Run It`)
      : d.cat === 'open' ? `${d.name}: Free Open-Weight Model, License & How to Run It`
      : dealTitle(d);
const desc = dealDesc(d);
    const url = `${SITE}/${d.slug}`;
    const tags = [kind && `<span class="tag">${esc(kind)}</span>`,
      d.card === false ? '<span class="tag ok">No card needed</span>' : d.card === true ? '<span class="tag">Card required</span>' : d.kind === 'discount' ? '<span class="tag">Paid offer</span>' : '<span class="tag">Card: check the provider</span>',
      d.expires && `<span class="tag">Ends ${esc(fmt(d.expires))}</span>`,
      xmas && '<a class="tag" href="/christmas-deals/">All Christmas deals</a>',
      (d.tags || []).includes('new-year-sale') && '<a class="tag" href="/new-year-deals/">All New Year deals</a>',
      d.cat === 'perk' && (d.tags || []).includes('open-source') && '<a class="tag" href="/open-source-programs/">All open source programs</a>',
      (d.tags || []).includes('lifetime') && '<a class="tag" href="/lifetime-deals/">All lifetime deals</a>',
      d.isNew && '<span class="tag new">New this week</span>'].filter(Boolean).join('');
    const related = relatedTo(d);
    const qa = quickQA(d);
    const ld = {
      '@type': 'BreadcrumbList',
      '@id': url + '#crumbs',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'DevDeals', item: SITE + '/' },
        { '@type': 'ListItem', position: 2, name: c.label, item: `${SITE}/${c.slug}/` },
        { '@type': 'ListItem', position: 3, name: d.name, item: url }
      ]
    };
    let origin = ''; try { origin = new URL(d.url).origin; } catch {}
    const page = {
      '@type': 'WebPage', '@id': url + '#page', url, name: title, description: desc, inLanguage: 'en',
      ...(d.added ? { datePublished: d.added } : {}), dateModified: checked(d),
      isPartOf: { '@type': 'WebSite', '@id': SITE + '/#site', name: 'DevDeals', url: SITE + '/' },
      publisher: { '@type': 'Organization', '@id': SITE + '/#org', name: 'DevDeals', url: SITE + '/' },
      about: { '@type': 'Organization', name: d.brand, ...(origin ? { url: origin } : {}) },
      breadcrumb: { '@id': url + '#crumbs' }
    };
    const faqAll = [...qa, ...(d.run?.faq || [])];
    const ldAll = { '@context': 'https://schema.org', '@graph': [ld, page, { '@type': 'FAQPage', '@id': url + '#faq', mainEntity: faqAll.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }] };
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="#F2F1EE">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(d.pitch)}">
<meta property="og:url" content="${url}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@wojakthedev">
<meta property="og:site_name" content="DevDeals">
<meta property="og:image" content="https://devdeals.site/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="DevDeals: free AI credits, open models and dev perks in one store">
<meta name="twitter:image" content="https://devdeals.site/og-image.png">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<link rel="canonical" href="${url}">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-96.png" type="image/png" sizes="96x96">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&family=Inter+Tight:wght@400;500;600;700;800&display=swap">
<link rel="stylesheet" href="/css/glass.css">
<script type="application/ld+json">${JSON.stringify(ldAll).replace(/</g, '\\u003c')}</script>
<script>window.DD_SITE = 'glass';</script>
<script src="/data/deals.js" defer></script>
<script src="/js/core.js" defer></script>
<script src="/js/app.js" defer></script>
<script src="/js/gate.js" defer></script>
</head>
<body class="is-deal" data-deal-page="${esc(d.id)}">
<a class="skip" href="#deal">Skip to the deal</a>

${bg}
${header}
<main class="dp" id="deal">
  <nav class="xp-crumbs dp-crumbs" aria-label="Breadcrumb"><a href="/">DevDeals</a><span aria-hidden="true">/</span><a href="/${c.slug}/">${esc(c.label)}</a><span aria-hidden="true">/</span><b>${esc(d.brand)}</b></nav>
  <article class="sheet-panel dp-panel" style="${vars(d)}">
    <div class="sh-hero">
      <span class="sh-icon">${icon(d, 74)}</span>
      ${(d.perks || []).slice(0, 3).map((p, i) => `<span class="sh-pill p${i + 1}">${esc(p)}</span>`).join('')}
    </div>
    <div class="sh-body">
      <p class="sh-meta">${esc(d.brand)} · ${esc(c.label)}</p>
      <h1>${esc(d.name)}</h1>
      <div class="sh-price"><b>${esc(d.value)}</b><span>${esc(d.valueNote || '')}</span></div>
      <p class="sh-pitch">${esc(d.pitch)}</p>
      <div class="sh-tags">${tags}</div>
      ${restOf(d).length > 3 ? `<p class="sh-details">${esc(/^[a-z]/.test(restOf(d)) ? d.details : restOf(d))}</p>` : ''}
      ${factsHtml(d)}
      ${(d.perks || []).length ? `<h2 class="dp-h">What you get</h2><ul class="dp-perks">${d.perks.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
      <h2 class="dp-h">How to claim</h2>
      <ol class="sh-steps">${(d.steps || []).map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      ${d.code ? `<div class="sh-code"><span>Code</span><code>${esc(d.code)}</code><button type="button" class="btn btn-glass btn-sm" data-action="copy-code" data-code="${esc(d.code)}">Copy</button></div>` : ''}
      <section class="dp-qa" aria-label="Quick answers"><h2 class="dp-h">Quick answers</h2><div class="dp-faq">${qa.map(([q, a], i) => `<details${i === 0 ? ' open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div></section>
      ${runHtml(d)}
      ${compareHtml(d)}
      ${moreBlock(d)}
      <p class="sh-src">${d.src ? `Source: <a href="${esc(safe(d.srcUrl || d.url))}" target="_blank" rel="noopener">${esc(d.src)}</a> · ` : ''}checked <time datetime="${esc(checked(d))}">${esc(fmt(checked(d)))}</time></p>
      <div class="sh-actions">
        <button type="button" class="btn btn-dark" data-action="grab" data-id="${esc(d.id)}" aria-pressed="false" data-on="In your bag" data-off="Add to bag" aria-label="Grab ${esc(d.name)}">${PLUS}<span>Add to bag</span></button>
        <a class="btn btn-glass" href="${esc(safe(d.url))}" target="_blank" rel="noopener" data-action="claim-link" data-id="${esc(d.id)}">Claim on ${esc(hostOf(d.url))}${OUT}</a>
      </div>
    </div>
  </article>
${related.length ? `  <section class="dp-more" aria-labelledby="dp-more-h">
    <header class="dp-more-head"><h2 id="dp-more-h">Similar <em>${esc(c.label)}</em></h2><a class="btn btn-glass btn-sm" href="/${c.slug}/">See all ${(byCat[d.cat] || []).length}</a></header>
    <ul class="dp-rel">${related.map(x => `
      <li><a href="/${x.slug}" style="${vars(x)}"><span class="dp-rel-ico">${icon(x, 22)}</span><span class="dp-rel-t"><b>${esc(x.name)}</b><small>${esc(x.brand)}</small></span><span class="dp-rel-v">${esc(x.value)}</span></a></li>`).join('')}
    </ul>
  </section>` : ''}
</main>
${tail}</body>
</html>
`;
  };
  // "How to run it" for model deals (chat online / free API / download / one command, plus full guides)
  const KIND = { web: 'Chat online', api: 'Free API', dl: 'Download', cmd: 'One command' };
  const copyBtn = t => `<button type="button" class="btn btn-glass btn-sm" data-action="copy-code" data-code="${esc(t)}">Copy</button>`;
  const runHtml = d => {
    const r = d.run; if (!r) return '';
    const way = w => w[0] === 'cmd'
      ? `<li class="dp-way"><div class="dp-way-h"><b>${esc(w[1])}</b><span class="dp-kind">${KIND.cmd}</span></div><div class="dp-cmd"><code>${esc(w[2])}</code>${copyBtn(w[2])}</div></li>`
      : `<li class="dp-way"><div class="dp-way-h"><b>${esc(w[1])}</b><span class="dp-kind">${KIND[w[0]] || 'Open'}</span><a href="${esc(safe(w[2]))}" target="_blank" rel="noopener nofollow">Open${OUT}</a></div></li>`;
    const prov = p => `<li class="dp-way"><div class="dp-way-h"><b>${esc(p.name)}</b>${p.badge ? `<span class="dp-kind">${esc(p.badge)}</span>` : ''}${p.url ? `<a href="${esc(safe(p.url))}" target="_blank" rel="noopener nofollow">Open${OUT}</a>` : ''}</div>${p.text ? `<p>${esc(p.text)}</p>` : ''}${p.base ? `<div class="dp-cmd"><span>Base URL</span><code>${esc(p.base)}</code>${copyBtn(p.base)}</div>` : ''}${p.model ? `<div class="dp-cmd"><span>Model</span><code>${esc(p.model)}</code>${copyBtn(p.model)}</div>` : ''}${p.cmd ? `<div class="dp-cmd"><span>Command</span><code>${esc(p.cmd)}</code>${copyBtn(p.cmd)}</div>` : ''}</li>`;
    let h = '<section class="dp-run" aria-label="How to run it"><h2 class="dp-h">How to run it</h2>';
    const facts = [['Made by', r.by], r.size && ['Size', r.size], ...(r.facts || [])].filter(Boolean);
    h += `<dl class="dp-facts">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
    if (r.about) h += r.about.map(p => `<p class="sh-details">${esc(p)}</p>`).join('');
    h += `<h3 class="dp-h3">Free ways to use it</h3><ul class="dp-ways">${(r.free || []).length ? r.free.map(prov).join('') : r.ways.map(way).join('')}</ul>`;
    if (r.free && r.ways.some(w => w[0] === 'cmd')) h += `<ul class="dp-ways">${r.ways.filter(w => w[0] === 'cmd').map(way).join('')}</ul>`;
    const dl = r.ways.find(w => w[0] === 'dl' && /huggingface\.co|ollama\.com/.test(w[2]));
    if (dl && !r.steps) h += `<h3 class="dp-h3">Run it on your computer</h3><ol class="sh-steps">
<li><span><b>Install a local runner.</b> <a href="https://lmstudio.ai" target="_blank" rel="noopener">LM Studio</a> (point and click) or <a href="https://ollama.com" target="_blank" rel="noopener">Ollama</a> (command line). Both are free.</span></li>
<li><span><b>Get the weights.</b> Search for <code>${esc(d.name.replace(/\s*\(Uncensored\)$/, ''))}</code> in LM Studio, or open the <a href="${esc(safe(dl[2]))}" target="_blank" rel="noopener nofollow">${esc(dl[1])}</a> link and pick a GGUF build.</span></li>
<li><span><b>Pick a size that fits.</b> A Q4 GGUF needs roughly 0.6 GB of GPU memory or RAM per billion parameters, so a 27B model wants about 16 GB and a 9B model about 6 GB.</span></li>
<li><span><b>Chat or call it like an API.</b> LM Studio serves an OpenAI-compatible API at <code>http://localhost:1234/v1</code>, and Ollama at <code>http://localhost:11434/v1</code>.</span></li></ol>`;
    if (r.steps) h += `<h3 class="dp-h3">Set up the free API</h3><ol class="sh-steps">${r.steps.map(([a, b]) => `<li><span><b>${esc(a)}.</b> ${esc(b)}</span></li>`).join('')}</ol>`;
    if (r.code) h += `<h3 class="dp-h3">Try it</h3><div class="dp-pre"><pre><code>${esc(r.code)}</code></pre>${copyBtn(r.code)}</div>`;
    if (r.limits) h += `<h3 class="dp-h3">Limits</h3><ul class="dp-list">${r.limits.map(x => `<li><span>${esc(x)}</span></li>`).join('')}</ul>`;
    if (r.faq) h += `<h3 class="dp-h3">FAQ</h3><div class="dp-faq">${r.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>`;
    return h + '<p class="dp-note">Free offers change often, so check the provider before you rely on one.</p></section>';
  };

  let dealCount = 0;
  for (const d of data.deals) {
    await writeFile(path.join(pub, d.slug + '.html'), dealPage(d));
    dealCount++;
  }

  // /about/: who runs DevDeals and how deals are checked (trust signals for search and answer engines)
  const nDeals = data.deals.length.toLocaleString('en-US');
  const catList = data.cats.map(c => `<li><a href="/${c.slug}/">${esc(c.label)}</a>: ${(byCat[c.id] || []).length} deals</li>`).join('');
  const aboutFaq = [
    ['What is DevDeals?', `DevDeals is a free store of ${nDeals} developer deals: free AI API tiers and credit grants, open-weight and uncensored AI models, free GPU and cloud credits, free hosting, databases and servers, dev tools, student offers and startup programs. Each deal has its own page with what you get, whether a card is needed and how to claim it.`],
    ['Who runs DevDeals?', 'DevDeals is built and run by an independent developer, @wojakthedev on X and GitHub. It is not affiliated with the companies it lists.'],
    ['How are deals checked?', `Each deal is checked against the provider's own pricing page, docs or announcement, and every page shows the date it was last checked (currently ${fmt(data.updated)}). Deals that close are removed.`],
    ['Does DevDeals link to official sites?', 'Yes. Every claim button and source link goes to the official provider. DevDeals does not resell credits or host anyone else\'s offer.'],
    ['Does DevDeals earn money from the links?', 'Almost all links are plain links with no tracking or referral. The one exception is the Hostinger coupon DEVDEALS, a referral code that supports the site and gives you 20% off.'],
    ['How do I suggest a deal or report a dead one?', 'Send it to @wojakthedev on X or the WojakDevAI Telegram channel with the official link.']
  ];
  aboutFaq.push(WHERE, ['Is devdeals.site legit?', 'DevDeals is a free directory. It does not sell anything, take payments or ask for a password or card. Each deal links to the official provider, and you sign up there. The site launched in December 2026, so it is still new.'],
    ['Is DevDeals connected to other sites with a similar name?', 'No. DevDeals is only at devdeals.site and is run by @wojakthedev. Other sites with similar names are separate.']);
  const latest0 = data.deals.reduce((m, d) => (d.added > m ? d.added : m), data.updated);
  const aboutUrl = `${SITE}/about/`;
  const aboutLd = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'AboutPage', '@id': aboutUrl + '#page', url: aboutUrl, name: 'About DevDeals', inLanguage: 'en', dateModified: data.updated,
      isPartOf: { '@type': 'WebSite', '@id': SITE + '/#site', name: 'DevDeals', url: SITE + '/' },
      mainEntity: { '@type': 'Organization', '@id': SITE + '/#org', name: 'DevDeals', url: SITE + '/', logo: SITE + '/favicon-512.png', founder: { '@type': 'Person', name: 'wojakthedev', url: 'https://x.com/wojakthedev' }, sameAs: ['https://x.com/wojakthedev', 'https://github.com/wojakthedev', 'https://t.me/WojakDevAI'] } },
    { '@type': 'FAQPage', '@id': aboutUrl + '#faq', mainEntity: aboutFaq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }
  ] };
  const aboutTitle = 'About DevDeals: who checks the deals and how';
  const aboutDesc = `DevDeals lists ${nDeals} free AI credits, open models and developer deals, each checked against the official provider. Who runs it, how deals are checked and how to suggest one.`;
  await mkdir(path.join(pub, 'about'), { recursive: true });
  const aboutHead = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(aboutTitle)}</title>
<meta name="description" content="${esc(aboutDesc)}">
<meta name="theme-color" content="#F2F1EE">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(aboutTitle)}">
<meta property="og:description" content="${esc(aboutDesc)}">
<meta property="og:url" content="${aboutUrl}">
<meta property="og:site_name" content="DevDeals">
<meta property="og:image" content="https://devdeals.site/og-image.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@wojakthedev">
<meta name="twitter:image" content="https://devdeals.site/og-image.png">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<link rel="canonical" href="${aboutUrl}">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&family=Inter+Tight:wght@400;500;600;700;800&display=swap">
<link rel="stylesheet" href="/css/glass.css">
<script>window.DD_SITE = 'glass';</script>
<script src="/data/deals.js" defer></script>
<script src="/js/core.js" defer></script>
<script src="/js/app.js" defer></script>
<script src="/js/gate.js" defer></script>
</head>`;
  await writeFile(path.join(pub, 'about', 'index.html'), `${aboutHead.replace('</head>', () => `<script type="application/ld+json">${JSON.stringify(aboutLd).replace(/</g, '\\u003c')}</script>\n</head>`)}
<body class="is-deal is-about">
${bg}
${header}
<main class="about" id="about">
  <nav class="xp-crumbs dp-crumbs" aria-label="Breadcrumb"><a href="/">DevDeals</a><span aria-hidden="true">/</span><b>About</b></nav>
  <article class="about-card">
    <h1>About DevDeals</h1>
    <p class="about-lead">DevDeals is a free store of <b>${nDeals} developer deals</b>: free AI API keys and credits, open-weight and uncensored AI models, GPU and cloud credits, free hosting and servers, dev tools, student offers and startup programs. Every deal links to the official provider and shows when it was last checked.</p>
    <h2 class="dp-h">How deals are checked</h2>
    <ul class="dp-list">
      <li><span>Each deal is checked against the provider's own pricing page, docs or announcement.</span></li>
      <li><span>Every deal page shows the value, whether a card is needed, how to claim it and the date it was checked. Last full check: <time datetime="${esc(data.updated)}">${esc(fmt(data.updated))}</time>.</span></li>
      <li><span>Links go to official sites only. Closed offers are removed.</span></li>
      <li><span>Free offers change fast, so confirm the details on the provider's page before you build on one.</span></li>
    </ul>
    <h2 class="dp-h">What's listed</h2>
    <ul class="about-cats">${catList}<li><a href="/uncensored-ai-models/">Uncensored AI models</a></li></ul>
    <h2 class="dp-h">FAQ</h2>
    <div class="dp-faq">${aboutFaq.map(([q, a], i) => `<details${i < 2 ? ' open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
  </article>
</main>
${tail}</body>
</html>
`);

  // Statistics computed from the deal data on every build.
  {
    const all = data.deals.filter(live), pc = (a, b) => Math.round(a / b * 100) + '%', num = x => x.toLocaleString('en-US');
    const known = all.filter(d => d.kind !== 'discount' && (d.card === true || d.card === false)), noCard = known.filter(d => d.card === false);
    const st = all.filter(d => d.cat === 'student'), ww = st.filter(d => (d.perks || []).includes('Worldwide'));
    const api = all.filter(d => d.cat === 'ai-api'), apiKnown = api.filter(d => d.card != null), apiNo = apiKnown.filter(d => d.card === false);
    const sup = all.filter(d => d.cat === 'startup'), supVal = sup.map(d => d.usd || 0).filter(x => x > 0).sort((a, b) => a - b), med = supVal[Math.floor(supVal.length / 2)];
    const kinds = Object.entries(data.kinds).map(([k, l]) => [l, all.filter(d => d.kind === k).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
    const cats2 = data.cats.map(c => [c, all.filter(d => d.cat === c.id)]).sort((a, b) => b[1].length - a[1].length);
    const pcts = st.map(d => +(/^-?(\d+)%$/.exec(d.value || '') || [])[1]).filter(Boolean).sort((a, b) => a - b), medPct = pcts[Math.floor(pcts.length / 2)];
    const url = `${SITE}/developer-deals-statistics/`, title = `Free Developer Tools Statistics (${Y}): ${num(all.length)} offers analyzed`;
    const desc = `How many free developer offers need a credit card, which types are most common and what startup and student programs give. Data from ${num(all.length)} offers.`;
    const facts = [`DevDeals lists ${num(all.length)} live offers for developers and students in ${data.cats.length} categories.`,
      `Of the ${num(known.length)} free offers, credits and programs where we know the card rule, ${pc(noCard.length, known.length)} (${num(noCard.length)}) can be started without a credit card.`,
      `Among AI APIs with a known card rule, ${apiNo.length} of ${apiKnown.length} (${pc(apiNo.length, apiKnown.length)}) need no card.`,
      `${kinds[0][0]} is the most common type of offer: ${num(kinds[0][1])} of ${num(all.length)} (${pc(kinds[0][1], all.length)}).`,
      `The median startup program with a stated value is worth $${num(med)} (${supVal.length} programs).`,
      `The median student discount is ${medPct}% (${pcts.length} offers with a percentage).`,
      `${ww.length} of ${st.length} student offers (${pc(ww.length, st.length)}) are listed as available worldwide.`];
    const faq = [['How many free developer tools need a credit card?', facts[1]], ['Do free AI APIs need a credit card?', facts[2]], ['How much are startup credits worth?', facts[4]], ['How big is a typical student discount?', facts[5]]];
    const head = aboutHead.replaceAll(esc(aboutTitle), esc(title)).replaceAll(esc(aboutDesc), esc(desc)).replaceAll(aboutUrl, url)
      .replace('</head>', () => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': [
        { '@type': 'Article', headline: title, description: desc, url, inLanguage: 'en', dateModified: latest0, author: { '@type': 'Person', name: 'wojakthedev', url: 'https://x.com/wojakthedev' }, publisher: { '@id': `${SITE}/#org` } }, ldFaq(faq)] }).replace(/</g, '\\u003c')}</script>\n</head>`);
    await mkdir(path.join(pub, 'developer-deals-statistics'), { recursive: true });
    await writeFile(path.join(pub, 'developer-deals-statistics', 'index.html'), `${head}
<body class="is-deal is-about">
${bg}
${header}
<main class="about" id="about">
  <nav class="xp-crumbs dp-crumbs" aria-label="Breadcrumb"><a href="/">DevDeals</a><span aria-hidden="true">/</span><b>Statistics</b></nav>
  <article class="about-card">
    <h1>Free developer tools in numbers</h1>
    <p class="about-lead">${esc(facts[1])} These figures come from the DevDeals catalogue and update when the catalogue does. Latest update: <time datetime="${latest0}">${fmt(latest0)}</time>.</p>
    <h2 class="dp-h">Key figures</h2>
    <ul class="dp-list">${facts.map(f => `<li><span>${esc(f)}</span></li>`).join('')}</ul>
    <h2 class="dp-h">Offers by category</h2>
    <div class="cmp"><table><thead><tr><th scope="col">Category</th><th scope="col">Offers</th><th scope="col">No card needed</th><th scope="col">Card rule known</th></tr></thead><tbody>${cats2.map(([c, l]) => `<tr><th scope="row"><a href="/${c.slug}/">${esc(c.label)}</a></th><td>${l.length}</td><td>${l.filter(d => d.card === false).length}</td><td>${l.filter(d => d.kind !== 'discount' && d.card != null).length}</td></tr>`).join('')}</tbody></table></div>
    <h2 class="dp-h">Offers by type</h2>
    <div class="cmp"><table><thead><tr><th scope="col">Type</th><th scope="col">Offers</th><th scope="col">Share</th></tr></thead><tbody>${kinds.map(([l, n]) => `<tr><th scope="row">${esc(l)}</th><td>${n}</td><td>${pc(n, all.length)}</td></tr>`).join('')}</tbody></table></div>
    <h2 class="dp-h">How this is counted</h2>
    <p>We count every live offer in the DevDeals catalogue. This is a curated list, not a survey of the whole market. Discounts are purchases, so they are left out of the card percentages. So are ${num(all.filter(d => d.kind !== 'discount' && d.card == null).length)} offers where the card rule is not confirmed. Startup values are the maximum each program states.</p>
    <p>You can quote these numbers with a link to this page.</p>
    <h2 class="dp-h">FAQ</h2>
    <div class="dp-faq">${faq.map(([q, a], i) => `<details${i < 2 ? ' open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
  </article>
</main>
${tail}</body>
</html>
`);
  }

  // Landing pages in other languages (scripts/glass-i18n.mjs).
  for (const p of i18nPages) {
    const list = sortForList(data.deals.filter(TOPICS[p.topic].pick)), t = p.t;
    const n = { all: list.length, nocard: list.filter(d => d.card === false).length };
    const title = p.title(n.all, Y), desc = p.desc(n.all), faq = p.faq(n), url = `${SITE}/${p.slug}/`;
    const head = aboutHead.replace('<html lang="en">', `<html lang="${p.lang}">`).replaceAll(esc(aboutTitle), esc(title)).replaceAll(esc(aboutDesc), esc(desc)).replaceAll(aboutUrl, url)
      .replace('</head>', `${hreflang(p.topic)}<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': [
        { '@type': 'CollectionPage', name: p.h1, url, inLanguage: p.lang, isPartOf: { '@id': `${SITE}/#site` }, mainEntity: { '@type': 'ItemList', numberOfItems: list.length, itemListElement: list.slice(0, 100).map((d, i) => ({ '@type': 'ListItem', position: i + 1, name: d.name, url: `${SITE}/${d.slug}` })) } }, ldFaq(faq)] }).replace(/</g, '\\u003c')}</script>\n</head>`);
    await mkdir(path.join(pub, p.slug), { recursive: true });
    await writeFile(path.join(pub, p.slug, 'index.html'), `${head}
<body class="is-deal is-about">
${bg}
${header}
<main class="about" id="about">
  <nav class="xp-crumbs dp-crumbs" aria-label="Breadcrumb"><a href="/">DevDeals</a><span aria-hidden="true">/</span><b>${esc(p.h1)}</b></nav>
  <article class="about-card">
    <h1>${esc(p.h1)}</h1>
    <p class="about-lead">${esc(p.lead)}</p>
    <h2 class="dp-h">${esc(t.list)}</h2>
    <ul class="dp-list">${list.map(d => `<li><span><a href="/${d.slug}">${esc(d.name)}</a>: ${esc([t.kinds[d.kind], amount(d), d.card === false ? t.card : ''].filter(Boolean).join(' · '))}</span></li>`).join('')}</ul>
    <p><a href="/${TOPICS[p.topic].en}/" hreflang="en">${esc(t.all.replace('{n}', count(data.cats.find(c => c.slug === TOPICS[p.topic].en).id)))}</a></p>
    <h2 class="dp-h">${esc(p.how[0])}</h2>
    <p>${esc(p.how[1])}</p>
    <h2 class="dp-h">${esc(t.faq)}</h2>
    <div class="dp-faq">${faq.map(([q, a], i) => `<details${i < 2 ? ' open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
    <p>${esc(t.note)}<time datetime="${esc(data.updated)}">${esc(data.updated)}</time>.</p>
    <p>${[['en', TOPICS[p.topic].en, 'English'], ...i18nPages.filter(q => q.topic === p.topic && q !== p).map(q => [q.lang, q.slug, q.t.name])].map(([l, u, nm]) => `<a href="/${u}/" hreflang="${l}" lang="${l}">${nm}</a>`).join(' · ')}</p>
  </article>
</main>
${tail}</body>
</html>
`);
  }

  // sitemap.xml for every page on devdeals.site
  const latest = data.deals.reduce((m, d) => (d.added > m ? d.added : m), data.updated);
  const mod = Object.fromEntries(data.deals.map(d => ['/' + d.slug, checked(d)]));
  for (const u of ['/', '/explore/', '/store/', '/perks/', '/christmas-deals/', '/new-year-deals/', '/open-source-programs/', '/lifetime-deals/', '/startups/', '/student-discounts-worldwide/', '/student-discounts-india/', '/students/', '/developer-deals-statistics/', '/free-ai-api-no-credit-card/', '/free-hosting-no-credit-card/', '/startup-programs-for-bootstrapped-startups/', '/ai-apis/', '/hosting/']) mod[u] = latest;
  // The sitemap lists the pages with enough of their own content. Short listings stay live and linked from
  // their category page; add detail to a deal and it joins the sitemap on the next build.
  const words = x => String(x || '').split(/\s+/).filter(Boolean).length;
  const strong = d => d.hot || d.premium || d.qa || d.seoTitle || SEARCHED.has(d.slug) || words([d.pitch, d.details, ...(d.perks || []), ...(d.steps || [])].join(' ')) >= 60;
  const urls = ['/', '/store/', '/about/', '/developer-deals-statistics/', ...catPages.map(p => `/${p[0]}/`), ...i18nPages.map(p => `/${p.slug}/`), ...data.deals.filter(strong).map(d => '/' + d.slug)];
  await writeFile(path.join(pub, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${SITE}${u}</loc><lastmod>${mod[u] || data.updated}</lastmod></url>`).join('\n')}
</urlset>
`);

  // llms.txt (llmstxt.org) + llms-full.txt: plain-markdown map of the site for AI assistants
  const line = d => `- [${d.name}](${SITE}/${d.slug}): ${[d.value, d.valueNote].filter(Boolean).join(' ')}. ${String(d.pitch || '').replace(/\s+/g, ' ').trim()}`;
  const inCat = id => data.deals.filter(d => d.cat === id);
  const hot = arr => [...arr].sort((a, b) => (b.hot ? 1 : 0) - (a.hot ? 1 : 0) || (b.usd || 0) - (a.usd || 0));
  const intro = `# DevDeals

> DevDeals (${SITE}) is a free, curated store of ${data.deals.length.toLocaleString('en-US')} developer deals: free AI API tiers and credit grants, open-weight models, free GPU and cloud credits, free hosting and databases, free servers, dev tools, student offers and startup programs. Every deal has its own page with the value, what you get, how to claim it and a link to the official provider. Last checked ${data.updated}.

Each deal page lives at ${SITE}/<deal-slug> and links only to the provider's official site. Prices and limits change; confirm on the provider's page before relying on a figure.

## Main pages

- [Home](${SITE}/): featured and premium deals
- [Store](${SITE}/store/): every deal, filterable and sortable
- [Explore](${SITE}/explore/): browse all deals by category
- [Uncensored AI models](${SITE}/uncensored-ai-models/): free uncensored and abliterated LLMs with how to run them
- [New Year deals for developers](${SITE}/new-year-deals/): sales open into January 2027 with promo codes and end dates
- [Christmas deals for developers](${SITE}/christmas-deals/): holiday 2026 sales with promo codes and end dates
- [Free software for open source projects](${SITE}/open-source-programs/): AI plans, hosting, CI and security tools for maintainers
- [Lifetime software deals](${SITE}/lifetime-deals/): developer tools with a one-time price
- [Free AI APIs with no credit card](${SITE}/free-ai-api-no-credit-card/): comparison table with limits
- [Free hosting with no credit card](${SITE}/free-hosting-no-credit-card/): comparison table of hosting and database plans
- [Startup programs for bootstrapped startups](${SITE}/startup-programs-for-bootstrapped-startups/): credits without VC funding
- [Developer deals statistics](${SITE}/developer-deals-statistics/): original numbers on cards, credits and discounts
- [Student discounts worldwide](${SITE}/student-discounts-worldwide/): student offers open outside the US
- [Student discounts in India](${SITE}/student-discounts-india/): offers for Indian students
${i18nPages.map(p => `- [${p.h1} (${p.t.name})](${SITE}/${p.slug}/)`).join('\n')}
- [About DevDeals](${SITE}/about/): who runs the site and how deals are checked
- [Sitemap](${SITE}/sitemap.xml): every URL on the site
- [Full deal list for LLMs](${SITE}/llms-full.txt): every deal as one markdown line

## Categories

${data.cats.map(c => `- [${c.label}](${SITE}/${c.slug}/): ${c.blurb || ''} (${inCat(c.id).length} deals)`).join('\n')}
`;
  const top = data.cats.map(c => { const a = hot(inCat(c.id)).slice(0, 12); return a.length ? `## Top ${c.label}\n\n${a.map(line).join('\n')}` : ''; }).filter(Boolean).join('\n\n');
  await writeFile(path.join(pub, 'llms.txt'), `${intro}\n${top}\n\n## Optional\n\n- [X / Twitter](https://x.com/wojakthedev): new deal announcements\n- [Telegram](https://t.me/WojakDevAI): deal alerts\n`);
  const full = data.cats.map(c => { const a = hot(inCat(c.id)); return a.length ? `## ${c.label} (${a.length})\n\n${a.map(line).join('\n')}` : ''; }).filter(Boolean).join('\n\n');
  await writeFile(path.join(pub, 'llms-full.txt'), `${intro}\n${full}\n`);

  return pages.length + catPages.length + dealCount;
}
