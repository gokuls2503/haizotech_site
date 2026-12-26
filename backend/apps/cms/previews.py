"""Can a client's website be shown live inside our page?

Many sites forbid it with a response header, and the browser never tells our page that it refused.
So the server looks at the headers when a client project is saved; the card uses the image otherwise.
"""
import ipaddress
import re
import socket
from fnmatch import fnmatch
from urllib.parse import urljoin, urlsplit

import requests
from django.conf import settings

HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; site preview check)", "Accept": "text/html"}
MAX_REDIRECTS = 5


def https(url):
    """Our own page is https, where browsers refuse to show an http one."""
    return re.sub(r"^http://", "https://", url, flags=re.I)


def is_public(host):
    """Never let the server be sent to itself or its private network."""
    try:
        found = socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)
        return all(ipaddress.ip_address(a[4][0]).is_global for a in found)
    except (OSError, ValueError):
        return False


def allows_framing(url, headers):
    site = urlsplit(url).hostname
    ours = [h for h in settings.ALLOWED_HOSTS if h != "*"]
    # several policies may arrive joined by commas, and every one of them must agree
    rules = re.findall(r"frame-ancestors([^;,]*)", headers.get("Content-Security-Policy", ""), re.I)
    if rules:  # browsers then ignore X-Frame-Options
        return all(any(_matches(s, site, ours) for s in rule.lower().split()) for rule in rules)
    option = headers.get("X-Frame-Options", "").strip().lower()
    return not option or (option == "sameorigin" and site in ours)


def _matches(source, site, ours):
    if source in ("*", "https:"):
        return True
    if source == "'self'":
        return site in ours
    host = re.sub(r"^https?://", "", source).split("/")[0].split(":")[0]
    return any(fnmatch(h, host) for h in ours)


def check(url):
    """Returns "ok", "blocked" (the site refuses) or "unreachable"."""
    url = https(url)
    try:
        for _ in range(MAX_REDIRECTS):
            parts = urlsplit(url)
            if parts.scheme != "https":
                return "blocked"
            if not is_public(parts.hostname):
                return "unreachable"
            with requests.get(url, headers=HEADERS, timeout=4, stream=True, allow_redirects=False) as r:
                if not allows_framing(url, r.headers) and not r.is_redirect:
                    return "blocked"
                if not r.is_redirect:
                    return "ok" if r.ok else "unreachable"
                url = urljoin(url, r.headers["Location"])
    except (requests.RequestException, ValueError):
        pass
    return "unreachable"
