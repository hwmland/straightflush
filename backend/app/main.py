import os
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app.config import load_config

app = FastAPI(title="StraightFlush", version="0.1.0")

config = load_config()

# --- API routes ---


@app.get("/api/health")
async def health():
    return {"status": "ok"}


# --- Serve frontend static files in production ---

static_dir = Path(__file__).resolve().parent.parent / "static"
if static_dir.is_dir():
    app.mount("/", StaticFiles(directory=str(static_dir), html=True), name="static")
