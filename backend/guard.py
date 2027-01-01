"""Protects the server before any route runs: request limits, request size and safe headers."""
import hashlib
import hmac
import time
from collections import Counter

from starlette.datastructures import MutableHeaders
from starlette.requests import Request
from starlette.responses import JSONResponse

import config
from rules import ApiError

# For one address and minute. All phones on the restaurant's Wi-Fi share one address, so these are high.
REQUESTS = 12_000  # an open guest page sends about 120
WRITES = 240
WRONG_PINS = 10
WALLET_CARDS = 30  # each one starts a program that signs it
MAX_BODY = 4_000_000  # bytes, a little more than the largest menu photo
STAFF_COOKIE = "rb_staff"

HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin",
    "Permissions-Policy": "geolocation=(self), camera=(), microphone=(), payment=()",
    "Cross-Origin-Opener-Policy": "same-origin",
}
POLICY = ("default-src 'self'; script-src 'self'{inline}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:;"
          " object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'")
INLINE_SCRIPTS = ("/games/", "/review.html")  # single-file pages without any data from guests

# ponytail: counts live in this one process and start again each minute, so a burst across
# two minutes can be double. Move them to a shared store if there is ever a second server.
counts = Counter()
minute = 0


def used(kind, who, add=0):
    """How often `who` has done this in the current minute."""
    global minute
    now = int(time.time() // 60)
    if now != minute:
        minute = now
        counts.clear()
    counts[kind, who] += add
    return counts[kind, who]


def staff_key():
    """Shows that a device has logged in before. It opens nothing by itself: the PIN is still needed."""
    return hmac.new(config.STAFF_PIN.encode(), b"staff device", hashlib.sha256).hexdigest()


def is_staff_device(request):
    return hmac.compare_digest(request.cookies.get(STAFF_COOKIE, "").encode(), staff_key().encode())


def address(request):
    """Behind a tunnel on this computer, uvicorn fills this in from the tunnel's X-Forwarded-For."""
    return request.client.host if request.client else ""


def problem(request):
    """The refusal for this request, or None."""
    if is_staff_device(request):
        return None
    who = address(request)
    if used("request", who, 1) > REQUESTS or request.method not in ("GET", "HEAD") and used("write", who, 1) > WRITES:
        return 429, "too_many_requests", "Too many requests. Please wait a minute."
    return None


class Guard:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        request, size = Request(scope), 0

        async def send_safely(message):
            if message["type"] == "http.response.start":
                headers, path = MutableHeaders(scope=message), scope["path"]
                for name, value in HEADERS.items():
                    headers[name] = value
                inline = " 'unsafe-inline'" if path.startswith(INLINE_SCRIPTS) else ""
                headers["Content-Security-Policy"] = POLICY.format(inline=inline)
                if path.startswith(("/api/pictures/", "/_astro/")) and message["status"] in (200, 206, 304):  # never keep an error
                    headers["Cache-Control"] = "public, max-age=31536000, immutable"  # a new photo or build gets a new name
                elif path.startswith("/api/"):
                    headers["Cache-Control"] = "no-store"
            await send(message)

        async def receive_some():
            nonlocal size
            message = await receive()
            size += len(message.get("body", b""))
            if size > MAX_BODY:
                raise ApiError(413, "too_big", "This is too big to send")
            return message

        length = request.headers.get("content-length", "0")
        refusal = problem(request)
        if not refusal and length.isdigit() and int(length) > MAX_BODY:
            refusal = 413, "too_big", "This is too big to send"
        if refusal:
            status, code, message = refusal
            wait = {"Retry-After": str(60 - int(time.time() % 60))} if status == 429 else None
            return await JSONResponse({"error": message, "code": code}, status, wait)(scope, receive, send_safely)
        await self.app(scope, receive_some, send_safely)
