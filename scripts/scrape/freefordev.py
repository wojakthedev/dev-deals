"""Pull the free-for-dev list (github.com/ripienaar/free-for-dev) into data/raw/freefordev.json, section by section."""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from fetch import get
root = os.path.join(os.path.dirname(__file__), '..', '..')
_, md = get('https://raw.githubusercontent.com/ripienaar/free-for-dev/master/README.md')
sec, out = None, []
for line in md.splitlines():
    h = re.match(r'^##\s+(.*)', line)
    if h: sec = h.group(1).strip(); continue
    m = re.match(r'^\s*\*\s+\[([^\]]+)\]\((https://[^)]+)\)\s*[—-]+\s*(.*)', line)
    if m and sec: out.append({'section': sec, 'name': m.group(1), 'url': m.group(2), 'text': m.group(3).strip()})
json.dump(out, open(os.path.join(root, 'data/raw/freefordev.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
print(len(out), 'entries')
