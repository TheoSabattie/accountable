"""Keeps the API to Accountable's own pages on this computer.

- The Host header must name this computer, so a website can't reach the API
  through DNS rebinding (its own name pointed at 127.0.0.1).
- A request that changes data must come from the page's own origin when the
  browser says where it comes from, so another website can't send one.
- A body must be JSON, declared as such: a browser can't send that from
  another website without asking first, and nothing here answers yes.
"""

from urllib.parse import urlsplit

from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1"}
WRITES = {"POST", "PUT", "PATCH", "DELETE"}
WITH_BODY = {"POST", "PUT", "PATCH"}


def _hostname(netloc: str) -> str | None:
    try:
        return urlsplit(f"//{netloc}").hostname
    except ValueError:
        return None


class LocalOnly:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        refusal = self._refusal(scope)
        if refusal is not None:
            return await refusal(scope, receive, send)
        await self.app(scope, receive, send)

    @staticmethod
    def _refusal(scope: Scope) -> JSONResponse | None:
        headers = {k.decode("latin-1").lower(): v.decode("latin-1") for k, v in scope["headers"]}
        host = headers.get("host", "")
        if _hostname(host) not in LOCAL_HOSTS:
            return JSONResponse({"detail": "unknown_host"}, status_code=400)

        method = scope["method"]
        if method not in WRITES:
            return None
        origin = headers.get("origin")
        if origin is not None and origin != f"{scope.get('scheme', 'http')}://{host}":
            return JSONResponse({"detail": "cross_origin"}, status_code=403)
        if method in WITH_BODY and _has_body(headers):
            media_type = headers.get("content-type", "").split(";")[0].strip().lower()
            if media_type != "application/json":
                return JSONResponse({"detail": "json_only"}, status_code=415)
        return None


def _has_body(headers: dict[str, str]) -> bool:
    if "transfer-encoding" in headers:
        return True
    try:
        return int(headers.get("content-length", "0")) > 0
    except ValueError:
        return True
