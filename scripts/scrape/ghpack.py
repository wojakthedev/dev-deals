"""Scrape GitHub Student Developer Pack partner offers into data/raw/ghpack.json (Scrapling parser)."""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from fetch import page
root = os.path.join(os.path.dirname(__file__), '..', '..')
p = page('https://education.github.com/pack')
out = []
for c in p.css('.pack-offer-card'):
    name = c.css('h3::text').get()
    hid = c.css('h3::attr(id)').get()
    about = c.css('h4 + p::text').get()
    offers = []
    for o in c.css('.color-bg-subtle'):
        offers.append({'text': ' '.join(o.css('p::text').getall()).strip(),
                       'tags': [t.strip() for t in o.css('.Label::text').getall()]})
    out.append({'name': (name or '').strip(), 'slug': hid, 'about': (about or '').strip(), 'offers': offers})
json.dump(out, open(os.path.join(root, 'data/raw/ghpack.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
print(len(out), 'partners')
