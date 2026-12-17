"""Small fetch helper: Python's urllib for the request, Scrapling's Selector for parsing.
(curl_cffi, which Scrapling's Fetcher uses, is blocked by Windows Application Control on this machine.)"""
import urllib.request, gzip
from scrapling.parser import Selector

UA = "DevDealsBot/1.0 (+https://devdeals.pages.dev)"

def get(url, timeout=30):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Encoding": "gzip"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        body = r.read()
        if r.headers.get("Content-Encoding") == "gzip":
            body = gzip.decompress(body)
        return r.status, body.decode("utf-8", "replace")

def page(url):
    status, html = get(url)
    return Selector(html, url=url)
