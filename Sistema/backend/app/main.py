# app/main.py
import os
import sys
import threading
import time
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from app.database import engine
from app.core.audit_executor import get_executor_status, shutdown_audit_executor
from app.core.gzip_middleware import SelectiveGZipMiddleware

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        yield
    finally:
        shutdown_audit_executor()


app = FastAPI(
    title="Geomechanical Window Mapping API",
    description="Backend alineado a base GEMA (SQL Server) con persistencia directa en [plt].[EnsayoPLT]",
    version="3.2",
    lifespan=lifespan,
)

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
uploads_dir = os.path.join(BASE_DIR, "uploads")
os.makedirs(uploads_dir, exist_ok=True)
os.makedirs(os.path.join(uploads_dir, "history"), exist_ok=True)

from fastapi.responses import JSONResponse

_BLOCKED_UPLOAD_PREFIXES = ("/api/uploads/history", "/api/uploads/plt_history")
_BLOCKED_UPLOAD_EXTS = (".json", ".xlsx", ".xlsm", ".xls", ".sqlite", ".tmp", ".cancel", ".lock", ".db")


@app.middleware("http")
async def block_sensitive_audit_uploads(request, call_next):
    path_low = request.url.path.lower()
    if path_low.startswith("/api/uploads/"):
        if any(path_low.startswith(p) for p in _BLOCKED_UPLOAD_PREFIXES) or path_low.endswith(_BLOCKED_UPLOAD_EXTS):
            return JSONResponse(status_code=403, content={"detail": "Acceso restringido. Use los endpoints autenticados de revisión."})
    return await call_next(request)


app.mount("/api/uploads", StaticFiles(directory=uploads_dir), name="uploads")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)
app.add_middleware(SelectiveGZipMiddleware, minimum_size=1024, compresslevel=4)

from app.routers.validation import router as validation_router
from app.routers.ventanas import router as ventanas_router
from app.routers.plt import router as plt_router
from app.routers.auditoria import router as auditoria_router
from app.routers.auditoria_plt import router as auditoria_plt_router
from app.routers.comparativo import router as comparativo_router
from app.routers.catalogs import router as catalogs_router
from app.routers.congruencia import router as congruencia_router
from app.routers.importador import router as importador_router
from app.auth.router import router as auth_router
from app.routers.admin import router as admin_router
from app.agents.router import router as scan_router

app.include_router(auth_router, prefix="/api/auth", tags=["Autenticación"])
app.include_router(admin_router, prefix="/api/admin", tags=["Administración de Usuarios"])
app.include_router(validation_router, prefix="/api", tags=["Validación de mapeo"])
app.include_router(ventanas_router, prefix="/api", tags=["Ventanas"])
app.include_router(plt_router, prefix="/api", tags=["Ensayos PLT"])
app.include_router(auditoria_plt_router, prefix="/api", tags=["Revisión QAQC Ensayos PLT"])
app.include_router(auditoria_router, prefix="/api", tags=["Revisión Geotécnica Masiva"])
app.include_router(comparativo_router, prefix="/api", tags=["Comparación de Revisiones"])
app.include_router(catalogs_router, prefix="/api", tags=["Catálogos"])
app.include_router(congruencia_router, prefix="/api", tags=["Congruencia Geomecánica"])
app.include_router(importador_router, prefix="/api", tags=["Importador de Excel"])
app.include_router(scan_router, prefix="/api", tags=["Agente de Escaneo IA"])

@app.get("/")
def read_root():
    return {"status": "online", "service": "Geomechanical Mapping Engine API", "bd": "GEMA + SQLite PLT"}

_HEALTH_CACHE_LOCK = threading.Lock()
_HEALTH_LAST_OK_AT = 0.0
_HEALTH_OK_TTL_S = 10.0


@app.get("/api/health")
def health_check(fresh: bool = Query(False)):
    global _HEALTH_LAST_OK_AT
    now = time.monotonic()
    if not fresh:
        with _HEALTH_CACHE_LOCK:
            if _HEALTH_LAST_OK_AT > 0 and (now - _HEALTH_LAST_OK_AT) < _HEALTH_OK_TTL_S:
                return {"status": "online", "bd": "ok", "cached": True, "audit_executor": get_executor_status()}
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        with _HEALTH_CACHE_LOCK:
            _HEALTH_LAST_OK_AT = time.monotonic()
        return {"status": "online", "bd": "ok", "audit_executor": get_executor_status()}
    except Exception:
        with _HEALTH_CACHE_LOCK:
            _HEALTH_LAST_OK_AT = 0.0
        raise HTTPException(status_code=503, detail="Base de datos no disponible")