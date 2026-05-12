import uuid
from dataclasses import dataclass, field

from app.config import load_config, load_sessions, save_sessions


@dataclass
class Session:
    id: str
    name: str
    organizer_id: str = ""
    organizer_name: str = ""
    cards: list[str] = field(default_factory=list)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "organizer_id": self.organizer_id,
            "organizer_name": self.organizer_name,
            "cards": self.cards,
        }


class SessionManager:
    def __init__(self) -> None:
        self.sessions: dict[str, Session] = {}
        # runtime-only: tracks connected users per session
        self.connected_users: dict[str, dict[str, str]] = {}  # session_id -> {user_id: user_name}
        # runtime-only: tracks observer status
        self.observers: dict[str, set[str]] = {}  # session_id -> set of user_ids
        # runtime-only: tracks votes
        self.votes: dict[str, dict[str, str]] = {}  # session_id -> {user_id: card_value}
        # runtime-only: tracks whether votes are revealed
        self.revealed: dict[str, bool] = {}  # session_id -> bool
        # runtime-only: tracks spy users
        self.spies: dict[str, set[str]] = {}  # session_id -> set of user_ids
        self._load()

    def _get_default_cards(self) -> list[str]:
        return load_config().get("cards", [])

    def _load(self) -> None:
        default_cards = load_config().get("cards", [])
        for s in load_sessions():
            cards = s.get("cards") or default_cards[:]
            session = Session(
                id=s["id"],
                name=s["name"],
                organizer_id=s.get("organizer_id", ""),
                organizer_name=s.get("organizer_name", ""),
                cards=cards,
            )
            self.sessions[session.id] = session

    def _save(self) -> None:
        save_sessions([s.to_dict() for s in self.sessions.values()])

    def create_session(self, name: str, organizer_id: str = "", organizer_name: str = "") -> Session:
        session_id = str(uuid.uuid4())
        session = Session(
            id=session_id,
            name=name,
            organizer_id=organizer_id,
            organizer_name=organizer_name,
            cards=self._get_default_cards(),
        )
        self.sessions[session_id] = session
        self.connected_users[session_id] = {}
        self.observers[session_id] = set()
        self.votes[session_id] = {}
        self.revealed[session_id] = False
        self.spies[session_id] = set()
        self._save()
        return session

    def get_session(self, session_id: str) -> Session | None:
        return self.sessions.get(session_id)

    def set_organizer(self, session_id: str, organizer_id: str, organizer_name: str) -> None:
        session = self.sessions.get(session_id)
        if session:
            session.organizer_id = organizer_id
            session.organizer_name = organizer_name
            self._save()

    def set_cards(self, session_id: str, cards: list[str]) -> None:
        session = self.sessions.get(session_id)
        if session:
            seen: set[str] = set()
            unique: list[str] = []
            for c in cards:
                if c not in seen:
                    seen.add(c)
                    unique.append(c)
            numeric = sorted(
                [c for c in unique if c != "?"],
                key=lambda x: float(x) if x.replace(".", "", 1).isdigit() else float("inf"),
            )
            session.cards = numeric + (["?"] if "?" in seen else [])
            self._save()

    def add_user(self, session_id: str, user_id: str, user_name: str) -> None:
        if session_id not in self.connected_users:
            self.connected_users[session_id] = {}
        self.connected_users[session_id][user_id] = user_name

    def remove_user(self, session_id: str, user_id: str) -> None:
        users = self.connected_users.get(session_id)
        if users and user_id in users:
            del users[user_id]
        self.observers.get(session_id, set()).discard(user_id)
        self.spies.get(session_id, set()).discard(user_id)
        self.votes.get(session_id, {}).pop(user_id, None)

    def set_observer(self, session_id: str, user_id: str, is_observer: bool) -> None:
        if session_id not in self.observers:
            self.observers[session_id] = set()
        if is_observer:
            self.observers[session_id].add(user_id)
            # Observers can't have votes
            self.votes.get(session_id, {}).pop(user_id, None)
        else:
            self.observers[session_id].discard(user_id)

    def get_users(self, session_id: str) -> list[dict]:
        users = self.connected_users.get(session_id, {})
        observers = self.observers.get(session_id, set())
        votes = self.votes.get(session_id, {})
        spies = self.spies.get(session_id, set())
        return [
            {"id": uid, "name": uname, "is_observer": uid in observers, "has_voted": uid in votes, "is_spy": uid in spies}
            for uid, uname in users.items()
        ]

    def set_spy(self, session_id: str, user_id: str, is_spy: bool) -> None:
        if session_id not in self.spies:
            self.spies[session_id] = set()
        if is_spy:
            self.spies[session_id].add(user_id)
        else:
            self.spies[session_id].discard(user_id)

    def set_vote(self, session_id: str, user_id: str, card: str) -> None:
        if session_id not in self.votes:
            self.votes[session_id] = {}
        current = self.votes[session_id].get(user_id)
        if current == card:
            del self.votes[session_id][user_id]
        else:
            self.votes[session_id][user_id] = card

    def get_votes(self, session_id: str) -> dict[str, str]:
        return dict(self.votes.get(session_id, {}))

    def reset_votes(self, session_id: str) -> None:
        self.votes[session_id] = {}
        self.revealed[session_id] = False

    def set_revealed(self, session_id: str, revealed: bool) -> None:
        self.revealed[session_id] = revealed

    def is_revealed(self, session_id: str) -> bool:
        return self.revealed.get(session_id, False)
