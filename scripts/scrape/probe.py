import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from fetch import get
for url in sys.argv[1:]:
    try:
        s, h = get(url); print(url, s, len(h))
    except Exception as e: print(url, 'ERR', e)
