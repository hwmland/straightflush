import json
import os
import secrets
from pathlib import Path

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from app.config import load_config
from app.sessions import SessionManager

app = FastAPI(title="StraightFlush", version="0.1.0")

config = load_config()
session_manager = SessionManager()

# WebSocket connections: session_id -> dict of user_id -> WebSocket
ws_connections: dict[str, dict[str, WebSocket]] = {}


def get_organizer_pwd() -> str:
    pwd = os.environ.get("ORGANIZER_PWD", "")
    if not pwd:
        raise RuntimeError("ORGANIZER_PWD not configured")
    return pwd


def get_spy_pwd() -> str | None:
    return os.environ.get("SPY_PWD", "") or None


# --- API routes ---


@app.get("/api/health")
async def health():
    return {"status": "ok"}


class CreateSessionRequest(BaseModel):
    name: str
    password: str
    creator_user_id: str = ""
    creator_user_name: str = ""


@app.post("/api/sessions")
async def create_session(req: CreateSessionRequest):
    organizer_pwd = get_organizer_pwd()
    if not secrets.compare_digest(req.password, organizer_pwd):
        from fastapi.responses import JSONResponse
        return JSONResponse(status_code=401, content={"detail": "Invalid password"})
    session = session_manager.create_session(
        req.name,
        organizer_id=req.creator_user_id,
        organizer_name=req.creator_user_name,
    )
    return {"id": session.id, "name": session.name, "organizer_id": session.organizer_id}


@app.get("/api/sessions/{session_id}")
async def get_session(session_id: str):
    session = session_manager.get_session(session_id)
    if not session:
        from fastapi.responses import JSONResponse
        return JSONResponse(status_code=404, content={"detail": "Session not found"})
    users = session_manager.get_users(session_id)
    return {
        "id": session.id,
        "name": session.name,
        "organizer_id": session.organizer_id,
        "organizer_name": session.organizer_name,
        "cards": session.cards,
        "users": users,
    }


class BecomeOrganizerRequest(BaseModel):
    password: str
    user_id: str
    user_name: str


class ListSessionsRequest(BaseModel):
    password: str


@app.post("/api/sessions/list")
async def list_sessions(req: ListSessionsRequest):
    organizer_pwd = get_organizer_pwd()
    if not secrets.compare_digest(req.password, organizer_pwd):
        from fastapi.responses import JSONResponse
        return JSONResponse(status_code=401, content={"detail": "Invalid password"})
    sessions = [
        {"id": s.id, "name": s.name, "organizer_name": s.organizer_name}
        for s in session_manager.sessions.values()
    ]
    return {"sessions": sessions}


class TakeSessionRequest(BaseModel):
    password: str
    session_id: str
    user_id: str
    user_name: str


@app.post("/api/sessions/take")
async def take_session(req: TakeSessionRequest):
    organizer_pwd = get_organizer_pwd()
    if not secrets.compare_digest(req.password, organizer_pwd):
        from fastapi.responses import JSONResponse
        return JSONResponse(status_code=401, content={"detail": "Invalid password"})
    session = session_manager.get_session(req.session_id)
    if not session:
        from fastapi.responses import JSONResponse
        return JSONResponse(status_code=404, content={"detail": "Session not found"})
    session_manager.set_organizer(req.session_id, req.user_id, req.user_name)
    await broadcast_users(req.session_id)
    return {"ok": True, "id": session.id}


@app.post("/api/sessions/{session_id}/become-organizer")
async def become_organizer(session_id: str, req: BecomeOrganizerRequest):
    session = session_manager.get_session(session_id)
    if not session:
        from fastapi.responses import JSONResponse
        return JSONResponse(status_code=404, content={"detail": "Session not found"})
    organizer_pwd = get_organizer_pwd()
    if not secrets.compare_digest(req.password, organizer_pwd):
        from fastapi.responses import JSONResponse
        return JSONResponse(status_code=401, content={"detail": "Invalid password"})
    session_manager.set_organizer(session_id, req.user_id, req.user_name)
    await broadcast_users(session_id)
    return {"ok": True}


class BecomeSpyRequest(BaseModel):
    password: str
    user_id: str


@app.post("/api/sessions/{session_id}/become-spy")
async def become_spy(session_id: str, req: BecomeSpyRequest):
    session = session_manager.get_session(session_id)
    if not session:
        from fastapi.responses import JSONResponse
        return JSONResponse(status_code=404, content={"detail": "Session not found"})
    spy_pwd = get_spy_pwd()
    if not spy_pwd:
        from fastapi.responses import JSONResponse
        return JSONResponse(status_code=403, content={"detail": "Spy mode not enabled"})
    if not secrets.compare_digest(req.password, spy_pwd):
        from fastapi.responses import JSONResponse
        return JSONResponse(status_code=401, content={"detail": "Invalid password"})
    session_manager.set_spy(session_id, req.user_id, True)
    await broadcast_users(session_id)
    return {"ok": True}


async def broadcast_users(session_id: str) -> None:
    users = session_manager.get_users(session_id)
    session = session_manager.get_session(session_id)
    message = json.dumps({
        "type": "users_updated",
        "session_name": session.name if session else "",
        "organizer_id": session.organizer_id if session else "",
        "organizer_name": session.organizer_name if session else "",
        "cards": session.cards if session else [],
        "users": users,
        "votes": session_manager.get_votes(session_id),
        "revealed": session_manager.is_revealed(session_id),
    })
    connections = ws_connections.get(session_id, {})
    dead = []
    for uid, ws in connections.items():
        try:
            await ws.send_text(message)
        except Exception:
            dead.append(uid)
    for uid in dead:
        connections.pop(uid, None)
        session_manager.remove_user(session_id, uid)


@app.websocket("/api/sessions/{session_id}/ws")
async def session_ws(websocket: WebSocket, session_id: str, user_id: str, user_name: str):
    session = session_manager.get_session(session_id)
    if not session:
        await websocket.close(code=4004, reason="Session not found")
        return

    await websocket.accept()

    # Register connection
    if session_id not in ws_connections:
        ws_connections[session_id] = {}
    ws_connections[session_id][user_id] = websocket
    session_manager.add_user(session_id, user_id, user_name)

    await broadcast_users(session_id)

    try:
        while True:
            raw = await websocket.receive_text()
            msg = json.loads(raw)
            msg_type = msg.get("type")
            if msg_type == "rename":
                new_name = msg.get("name", "").strip()
                if new_name:
                    session_manager.add_user(session_id, user_id, new_name)
                    # Also update organizer_name if this user is the organizer
                    s = session_manager.get_session(session_id)
                    if s and s.organizer_id == user_id:
                        session_manager.set_organizer(session_id, user_id, new_name)
                    await broadcast_users(session_id)
            elif msg_type == "set_observer":
                is_observer = bool(msg.get("is_observer", False))
                session_manager.set_observer(session_id, user_id, is_observer)
                await broadcast_users(session_id)
            elif msg_type == "set_spy":
                is_spy = bool(msg.get("is_spy", False))
                session_manager.set_spy(session_id, user_id, is_spy)
                await broadcast_users(session_id)
            elif msg_type == "update_cards":
                s = session_manager.get_session(session_id)
                if s and s.organizer_id == user_id:
                    new_cards = msg.get("cards", [])
                    if isinstance(new_cards, list):
                        session_manager.set_cards(
                            session_id,
                            [str(c).strip() for c in new_cards if str(c).strip()],
                        )
                        await broadcast_users(session_id)
            elif msg_type == "vote":
                card = str(msg.get("card", "")).strip()
                if card and not session_manager.is_revealed(session_id):
                    observers = session_manager.observers.get(session_id, set())
                    if user_id not in observers:
                        session_manager.set_vote(session_id, user_id, card)
                        await broadcast_users(session_id)
            elif msg_type == "reset_votes":
                s = session_manager.get_session(session_id)
                if s and s.organizer_id == user_id:
                    session_manager.reset_votes(session_id)
                    await broadcast_users(session_id)
            elif msg_type == "reveal_votes":
                s = session_manager.get_session(session_id)
                if s and s.organizer_id == user_id:
                    session_manager.set_revealed(session_id, True)
                    await broadcast_users(session_id)
            elif msg_type == "revote":
                s = session_manager.get_session(session_id)
                if s and s.organizer_id == user_id:
                    session_manager.set_revealed(session_id, False)
                    await broadcast_users(session_id)
    except WebSocketDisconnect:
        pass
    finally:
        ws_connections.get(session_id, {}).pop(user_id, None)
        session_manager.remove_user(session_id, user_id)
        await broadcast_users(session_id)


# --- Serve frontend static files in production ---

static_dir = Path(__file__).resolve().parent.parent / "static"
if static_dir.is_dir():
    app.mount("/", StaticFiles(directory=str(static_dir), html=True), name="static")
