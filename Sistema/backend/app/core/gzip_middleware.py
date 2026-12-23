"""
app/core/gzip_middleware.py
Middleware ASGI de compresión GZip selectiva:
  - Usa compresslevel=4 (rápido, bajo impacto en el event loop) en lugar del 9 por defecto de Starlette.
  - Omite respuestas ya comprimidas (.xlsx, .xlsm, .xls, .zip, imágenes, pdf, octet-stream),
    SSE (text/event-stream) y endpoints de descarga/exportación de Excel.
"""
from starlette.middleware.gzip import GZipMiddleware, GZipResponder
from starlette.datastructures import Headers
from starlette.types import ASGIApp, Message, Receive, Scope, Send

_SKIP_EXTS = (
    ".xlsx", ".xlsm", ".xls", ".zip", ".gz", ".png", ".jpg", ".jpeg",
    ".webp", ".gif", ".bmp", ".tiff", ".pdf", ".mp4", ".webm",
)
_SKIP_PATH_SUBSTRINGS = (
    "/reporte-excel",
    "/exportar",
    "/export",
    "/comparativo/reporte",
    "/comparativo/importar-y-comparar",
    "/congruencia/auditar",
    "/congruencia/comparar",
)
_SKIP_CONTENT_TYPES = (
    "text/event-stream",
    "spreadsheetml",
    "ms-excel",
    "application/zip",
    "application/gzip",
    "application/octet-stream",
    "application/pdf",
    "image/",
    "audio/",
    "video/",
)


class _SelectiveGZipResponder(GZipResponder):
    def __init__(self, app: ASGIApp, minimum_size: int, compresslevel: int = 4) -> None:
        super().__init__(app, minimum_size, compresslevel=compresslevel)
        self._skip_by_type = False

    async def send_with_compression(self, message: Message) -> None:
        message_type = message["type"]
        if message_type == "http.response.start":
            headers = Headers(raw=message.get("headers", []))
            content_type = headers.get("content-type", "").lower()
            content_encoding = headers.get("content-encoding", "").lower()
            if content_encoding or any(ct in content_type for ct in _SKIP_CONTENT_TYPES):
                self._skip_by_type = True
                self.initial_message = message
                await self.send(message)
                return
        elif self._skip_by_type:
            await self.send(message)
            return
        await super().send_with_compression(message)


class SelectiveGZipMiddleware(GZipMiddleware):
    def __init__(self, app: ASGIApp, minimum_size: int = 1024, compresslevel: int = 4) -> None:
        super().__init__(app, minimum_size=minimum_size, compresslevel=compresslevel)

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        path_low = scope.get("path", "").lower()
        if path_low.endswith(_SKIP_EXTS) or any(sub in path_low for sub in _SKIP_PATH_SUBSTRINGS):
            await self.app(scope, receive, send)
            return

        headers = Headers(scope=scope)
        if "gzip" in headers.get("Accept-Encoding", ""):
            responder = _SelectiveGZipResponder(
                self.app,
                self.minimum_size,
                compresslevel=self.compresslevel,
            )
            await responder(scope, receive, send)
            return

        await self.app(scope, receive, send)
