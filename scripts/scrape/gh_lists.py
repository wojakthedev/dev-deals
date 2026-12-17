"""Parse the saved free-for-dev and discount-for-student-dev READMEs into data/raw/*.json.
Usage: python -I scripts/scrape/gh_lists.py data/raw/src/gh data/raw"""
import json, os, re, sys
src, out = sys.argv[1], sys.argv[2]
ITEM = re.compile(r'^(\s*)[*-]\s+\[([^\]]+)\]\((https?://[^)\s]+)\)\s*(?:\[[^\]]*\]\s*)?[—–:-]*\s*(.*)')
def parse(fn):
    sec, rows = None, []
    for line in open(os.path.join(src, fn), encoding='utf-8').read().splitlines():
        h = re.match(r'^##\s+(.*)', line)
        if h: sec = h.group(1).strip(); continue
        m = ITEM.match(line)
        if not (m and sec) or len(m.group(1)) > 4: continue
        text = re.sub(r'\[([^\]]+)\]\([^)]+\)', r'\1', m.group(4)).strip()
        name = re.sub(r'\s+', ' ', m.group(2)).strip()
        if '#' in m.group(3) and 'github.com' in m.group(3) and not text: continue
        rows.append({'section': sec, 'name': name, 'url': m.group(3), 'text': text})
    return rows
a, b = parse('free-for-dev.md'), parse('student-dev.md')
json.dump(a, open(os.path.join(out, 'freefordev.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
json.dump(b, open(os.path.join(out, 'studentdev.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
print(len(a), 'dev tools,', len(b), 'student')
