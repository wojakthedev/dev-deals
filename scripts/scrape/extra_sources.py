"""Parse saved copies of freevps.surge.sh and the two studentoffers sites into data/raw/*.json."""
import json, re, sys, html
from pathlib import Path
from scrapling.parser import Selector

SRC = Path(sys.argv[1])
OUT = Path(sys.argv[2])

def txt(node, sel):
    return ' '.join(s.strip() for s in node.css(sel + '::text').getall() if s.strip())

# freevps: one <article class="card"> per host
page = Selector((SRC / 'freevps.html').read_text(encoding='utf-8'))
hosts = []
for a in page.css('article.card'):
    specs = {}
    for d in a.css('dl.specs > div'):
        specs[txt(d, 'dt')] = txt(d, 'dd')
    catch = ' '.join(t.strip() for t in a.css('p.catch::text').getall() if t.strip())
    hosts.append({
        'name': txt(a, 'h3 a'),
        'url': a.css('h3 a::attr(href)').get(),
        'type': a.attrib.get('data-type'),
        'card': a.attrib.get('data-card'),
        'tag': txt(a, '.thumb .tag'),
        'key': txt(a, '.thumb .key'),
        'blurb': txt(a, 'p.bl'),
        'pills': a.css('.pills .pill::text').getall(),
        'specs': specs,
        'catch': catch,
        'steps': [' '.join(li.css('span::text').getall()).strip() for li in a.css('ol.steps > li')],
    })
(OUT / 'freevps.json').write_text(json.dumps(hosts, indent=1, ensure_ascii=False), encoding='utf-8')
print('freevps hosts', len(hosts))

# studentoffers-app: static cards
page = Selector((SRC / 'so-app.html').read_text(encoding='utf-8'))
app = []
for a in page.css('article.card'):
    app.append({
        'name': txt(a, 'h3'),
        'cat': a.attrib.get('data-cat'),
        'gh': a.attrib.get('data-gh'),
        'offer': ' '.join(a.css('p.perk::text').getall()).strip(),
        'elig': ' '.join(a.css('p.elig::text').getall()).strip(),
        'url': a.css('a.claim::attr(href)').get(),
    })
(OUT / 'studentoffers-app.json').write_text(json.dumps(app, indent=1, ensure_ascii=False), encoding='utf-8')
print('studentoffers-app', len(app))

# studentoffers (StudentsHere): offer objects inside the JS bundle
js = (SRC / 'so-main.js').read_text(encoding='utf-8')
main = []
for m in re.finditer(r'\{"id":\d+,"name":"(?:[^"\\]|\\.)*","offer":.*?"accentSoft":"[^"]*"\}', js):
    try:
        main.append(json.loads(m.group(0)))
    except json.JSONDecodeError:
        pass
(OUT / 'studentoffers.json').write_text(json.dumps(main, indent=1, ensure_ascii=False), encoding='utf-8')
print('studentoffers', len(main))
