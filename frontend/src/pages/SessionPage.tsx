import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import BecomeOrganizerDialog from "../components/BecomeOrganizerDialog";
import BecomeSpyDialog from "../components/BecomeSpyDialog";
import EditCardsDialog from "../components/EditCardsDialog";
import "./SessionPage.css";

interface User {
  id: string;
  name: string;
  is_observer: boolean;
  is_spy?: boolean;
}

interface VoteStats {
  avg: number | null;
  median: number | null;
  stddev: number | null;
  min: number | null;
  max: number | null;
  histogram: { value: string; count: number }[];
  colorMap: Record<string, "min" | "max" | "median">;
}

function computeStats(votes: Record<string, string>): VoteStats {
  const empty: VoteStats = { avg: null, median: null, stddev: null, min: null, max: null, histogram: [], colorMap: {} };
  const allValues = Object.values(votes);
  if (!allValues.length) return empty;

  // Histogram: all votes including "?"
  const counts: Record<string, number> = {};
  for (const v of allValues) counts[v] = (counts[v] || 0) + 1;
  const histogram = Object.entries(counts).map(([value, count]) => ({ value, count }));
  // Sort histogram: numeric first, then "?"
  histogram.sort((a, b) => {
    const an = parseFloat(a.value), bn = parseFloat(b.value);
    if (!isNaN(an) && !isNaN(bn)) return an - bn;
    if (!isNaN(an)) return -1;
    if (!isNaN(bn)) return 1;
    return 0;
  });

  const numericEntries = Object.entries(votes).filter(([, v]) => v !== "?" && !isNaN(parseFloat(v)));
  if (!numericEntries.length) return { ...empty, histogram };

  const nums = numericEntries.map(([, v]) => parseFloat(v));
  const sorted = [...nums].sort((a, b) => a - b);
  const avg = nums.reduce((s, n) => s + n, 0) / nums.length;
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  const stddev = Math.sqrt(nums.reduce((s, n) => s + (n - avg) ** 2, 0) / nums.length);
  const min = sorted[0];
  const max = sorted[sorted.length - 1];

  // Color map: min=green, max=red, closest-to-median=blue. Priority: min > max > median.
  const colorMap: Record<string, "min" | "max" | "median"> = {};
  // Find closest to median (by absolute diff) among numeric voters
  let closestDiff = Infinity;
  let closestId = "";
  for (const [uid, v] of numericEntries) {
    const diff = Math.abs(parseFloat(v) - median);
    if (diff < closestDiff) { closestDiff = diff; closestId = uid; }
  }
  if (closestId) colorMap[closestId] = "median";
  // max overrides median
  for (const [uid, v] of numericEntries) {
    if (parseFloat(v) === max) colorMap[uid] = "max";
  }
  // min overrides max
  for (const [uid, v] of numericEntries) {
    if (parseFloat(v) === min) colorMap[uid] = "min";
  }

  return { avg, median, stddev, min, max, histogram, colorMap };
}

const STORAGE_KEY_USER_ID = "straightflush_user_id";
const STORAGE_KEY_USER_NAME = "straightflush_user_name";

function getOrCreateUserId(): string {
  let id = localStorage.getItem(STORAGE_KEY_USER_ID);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(STORAGE_KEY_USER_ID, id);
  }
  return id;
}

function distributeUsers(users: User[]): { top: User[]; right: User[]; bottom: User[]; left: User[] } {
  const n = users.length;
  // At most 1 user on left, at most 1 on right; rest spread across top and bottom
  const leftCount = n >= 3 ? 1 : 0;
  const rightCount = n >= 4 ? 1 : 0;
  const remaining = n - leftCount - rightCount;
  const topCount = Math.ceil(remaining / 2);
  const bottomCount = Math.floor(remaining / 2);

  return {
    top: users.slice(0, topCount),
    bottom: users.slice(topCount, topCount + bottomCount),
    left: users.slice(topCount + bottomCount, topCount + bottomCount + leftCount),
    right: users.slice(topCount + bottomCount + leftCount),
  };
}

function SessionPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const [sessionName, setSessionName] = useState("");
  const [organizerId, setOrganizerId] = useState("");
  const [cards, setCards] = useState<string[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [userName, setUserName] = useState(() => localStorage.getItem(STORAGE_KEY_USER_NAME) || "");
  const [nameConfirmed, setNameConfirmed] = useState(() => !!localStorage.getItem(STORAGE_KEY_USER_NAME));
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [isObserver, setIsObserver] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showBecomeOrganizer, setShowBecomeOrganizer] = useState(false);
  const [showEditCards, setShowEditCards] = useState(false);
  const [showBecomeSpy, setShowBecomeSpy] = useState(false);
  const [showConfirmReset, setShowConfirmReset] = useState(false);
  const [votes, setVotes] = useState<Record<string, string>>({});
  const [revealed, setRevealed] = useState(false);
  const [isSpy, setIsSpy] = useState(false);
  const [error, setError] = useState("");
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<number | null>(null);
  const userId = useRef(getOrCreateUserId());

  const sendWs = (msg: object) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  };

  const connectWs = (uid: string, name: string) => {
    if (!sessionId) return;
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/api/sessions/${sessionId}/ws?user_id=${encodeURIComponent(uid)}&user_name=${encodeURIComponent(name)}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === "users_updated") {
        setUsers(data.users);
        if (data.session_name) setSessionName(data.session_name);
        if (data.organizer_id !== undefined) setOrganizerId(data.organizer_id);
        if (data.cards?.length) setCards(data.cards);
        if (data.votes !== undefined) setVotes(data.votes);
        if (data.revealed !== undefined) setRevealed(data.revealed);
        const self = (data.users as User[]).find((u) => u.id === uid);
        if (self) {
          setIsObserver(self.is_observer);
          setIsSpy(!!self.is_spy);
        }
      }
    };

    ws.onclose = () => {
      wsRef.current = null;
      reconnectTimer.current = window.setTimeout(() => connectWs(uid, name), 2000);
    };
    ws.onerror = () => ws.close();
  };

  const handleNameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = userName.trim();
    if (!trimmed) return;
    setUserName(trimmed);
    localStorage.setItem(STORAGE_KEY_USER_NAME, trimmed);
    setNameConfirmed(true);
  };

  const handleRename = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = renameValue.trim();
    if (!trimmed) return;
    setUserName(trimmed);
    localStorage.setItem(STORAGE_KEY_USER_NAME, trimmed);
    setRenaming(false);
    sendWs({ type: "rename", name: trimmed });
  };

  const handleObserverToggle = () => {
    const next = !isObserver;
    setIsObserver(next);
    sendWs({ type: "set_observer", is_observer: next });
  };

  const handleSaveCards = (newCards: string[]) => {
    sendWs({ type: "update_cards", cards: newCards });
    setShowEditCards(false);
  };

  const handleVote = (card: string) => {
    if (isObserver || revealed) return;
    sendWs({ type: "vote", card });
  };

  const isOrganizer = userId.current === organizerId;
  const myVote = votes[userId.current] || "";
  const voters = users.filter((u) => !u.is_observer);
  const allVoted = voters.length > 0 && voters.every((u) => !!votes[u.id]);
  const stats = revealed ? computeStats(votes) : null;
  const spyStats = isSpy ? computeStats(votes) : null;

  useEffect(() => {
    if (!nameConfirmed || !sessionId) return;
    fetch(`/api/sessions/${sessionId}`)
      .then((res) => {
        if (!res.ok) { setError("Session not found"); return null; }
        return res.json();
      })
      .then((data) => {
        if (data) {
          setSessionName(data.name);
          if (data.organizer_id !== undefined) setOrganizerId(data.organizer_id);
          if (data.cards?.length) setCards(data.cards);
          connectWs(userId.current, userName);
        }
      })
      .catch(() => setError("Connection error"));
    return () => {
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      if (wsRef.current) { wsRef.current.onclose = null; wsRef.current.close(); }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nameConfirmed, sessionId]);

  useEffect(() => {
    if (!menuOpen) return;
    const handler = () => setMenuOpen(false);
    window.addEventListener("click", handler);
    return () => window.removeEventListener("click", handler);
  }, [menuOpen]);

  if (error) {
    return (
      <div className="error-page">
        <h1>Error</h1>
        <p>{error}</p>
      </div>
    );
  }

  if (!nameConfirmed) {
    return (
      <div className="join-page">
        <div className="join-card">
          <h1>Join Session</h1>
          <form onSubmit={handleNameSubmit}>
            <label>Your Name</label>
            <input
              type="text"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              required
              autoFocus
            />
            <button type="submit" className="primary">Join</button>
          </form>
        </div>
      </div>
    );
  }

  const sides = distributeUsers(users);

  const renderUser = (u: User) => {
    const isUserOrganizer = u.id === organizerId;
    const isSelf = u.id === userId.current;
    const userVote = votes[u.id];
    const hasVoted = !!userVote;
    const showValue = revealed || isSelf;

    let cardContent: React.ReactNode = null;
    if (u.is_observer) {
      cardContent = <span className="user-card__observer-icon">&#128065;</span>;
    } else if (hasVoted && showValue) {
      cardContent = userVote === "?" ? <span className="user-card__vote-icon">&#128065;</span> : <span className="user-card__vote-value">{userVote}</span>;
    }

    let cardClass = "user-card";
    if (u.is_observer) cardClass += " user-card--observer";
    else if (hasVoted && !showValue) cardClass += " user-card--voted";
    else if (hasVoted && showValue) {
      const color = stats?.colorMap[u.id];
      if (color === "min") cardClass += " user-card--min";
      else if (color === "max") cardClass += " user-card--max";
      else if (color === "median") cardClass += " user-card--median";
      else cardClass += " user-card--revealed";
    }

    return (
      <div className="user-seat" key={u.id}>
        <div className={cardClass}>{cardContent}</div>
        <span className="user-name">
          {isUserOrganizer && <span className="user-badge--crown" title="Organizer">&#9819;</span>}
          {isSelf && !isUserOrganizer && <span className="user-badge--self">&#9679;</span>}
          {u.name}
        </span>
      </div>
    );
  };

  return (
    <div className="session-page">
      <header className="session-header">
        <span className="session-header__title">{sessionName || "Loading..."}</span>

        <div className="session-header__controls">
          {revealed && <span className="session-header__revealed-badge">Revealed</span>}

          <button
            className={`observer-toggle${isObserver ? " observer-toggle--active" : ""}`}
            onClick={handleObserverToggle}
            title={isObserver ? "Click to stop observing" : "Click to become observer"}
            type="button"
          >
            <span>&#128065;</span>
            Observer
          </button>

          {renaming ? (
            <form onSubmit={handleRename} className="rename-form">
              <input
                className="rename-input"
                type="text"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                autoFocus
                onBlur={() => setRenaming(false)}
              />
            </form>
          ) : (
            <span
              className="session-header__user"
              onClick={() => { setRenameValue(userName); setRenaming(true); }}
              title="Click to change name"
            >
              {isOrganizer
                ? <span className="session-header__user-icon session-header__user-icon--crown" title="Organizer">&#9819;</span>
                : <span className="session-header__user-icon">&#9679;</span>}
              {userName}
            </span>
          )}

          <div className="hamburger-wrapper">
            <button
              className="hamburger-btn"
              type="button"
              onClick={(e) => { e.stopPropagation(); setMenuOpen((o) => !o); }}
              title="Menu"
            >
              &#9776;
            </button>
            {menuOpen && (
              <div className="hamburger-dropdown">
                {isOrganizer && (
                  <button
                    type="button"
                    className="hamburger-item"
                    onClick={() => { setMenuOpen(false); setShowEditCards(true); }}
                  >
                    &#9830; Edit cards
                  </button>
                )}
                <button
                  type="button"
                  className="hamburger-item hamburger-item--spy"
                  onClick={() => {
                    setMenuOpen(false);
                    if (isSpy) {
                      sendWs({ type: "set_spy", is_spy: false });
                    } else {
                      setShowBecomeSpy(true);
                    }
                  }}
                >
                  <span className={`spy-checkbox${isSpy ? " spy-checkbox--active" : ""}`} />
                  Spy mode
                </button>
                <button
                  type="button"
                  className="hamburger-item"
                  onClick={() => { setMenuOpen(false); setShowBecomeOrganizer(true); }}
                >
                  &#9819; Become organizer
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="table-area">
        <div className="table-layout">
          <div className="table-side table-side--top">{sides.top.map(renderUser)}</div>
          <div className="table-side table-side--left">{sides.left.map(renderUser)}</div>
          <div className="table-center">
            {revealed && stats && stats.avg !== null ? (
              <div className="table-stats">
                <div className="table-stats__numbers">
                  <div className="table-stats__item">
                    <span className="table-stats__label">Avg</span>
                    <span className="table-stats__value">{stats.avg !== null ? stats.avg.toFixed(1) : "N/A"}</span>
                  </div>
                  <div className="table-stats__item">
                    <span className="table-stats__label">Median</span>
                    <span className="table-stats__value">{stats.median !== null ? stats.median.toFixed(1) : "N/A"}</span>
                  </div>
                  <div className="table-stats__item">
                    <span className="table-stats__label">Std Dev</span>
                    <span className="table-stats__value">{stats.stddev !== null ? stats.stddev.toFixed(1) : "N/A"}</span>
                  </div>
                </div>
                {stats.histogram.length > 0 && (
                  <div className="table-stats__histogram">
                    <ResponsiveContainer width="100%" height={100}>
                      <BarChart data={stats.histogram} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                        <XAxis dataKey="value" tick={{ fill: "#7a96a8", fontSize: 11 }} />
                        <YAxis tick={{ fill: "#7a96a8", fontSize: 11 }} allowDecimals={false} />
                        <Tooltip
                          contentStyle={{ background: "#222e3c", border: "1px solid #2e4055", borderRadius: 6 }}
                          labelStyle={{ color: "#ccd8e4" }}
                          itemStyle={{ color: "#4a7fa0" }}
                        />
                        <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                          {stats.histogram.map((entry) => (
                            <Cell key={entry.value} fill={entry.value === "?" ? "#7a96a8" : "#4a7fa0"} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            ) : revealed ? (
              <span className="table-center__label">Nobody voted yet</span>
            ) : (
              users.length === 0 && <span className="table-center__label">Waiting for players...</span>
            )}
          </div>
          <div className="table-side table-side--right">{sides.right.map(renderUser)}</div>
          <div className="table-side table-side--bottom">{sides.bottom.map(renderUser)}</div>
        </div>

        {isOrganizer && (
          <div className="organizer-controls">
            <button
              type="button"
              className="organizer-btn organizer-btn--reset"
              onClick={() => {
                if (!revealed && Object.keys(votes).length > 0) {
                  setShowConfirmReset(true);
                } else {
                  sendWs({ type: "reset_votes" });
                }
              }}
              title="Clear all votes"
            >
              Reset
            </button>
            {!revealed ? (
              <button
                type="button"
                className={`organizer-btn organizer-btn--reveal${allVoted ? " organizer-btn--reveal-ready" : ""}`}
                onClick={() => sendWs({ type: "reveal_votes" })}
                title={allVoted ? "All players voted — reveal!" : "Show all votes"}
              >
                Reveal
              </button>
            ) : (
              <button
                type="button"
                className="organizer-btn organizer-btn--revote"
                onClick={() => sendWs({ type: "revote" })}
                title="Allow voting again"
              >
                Revote
              </button>
            )}
          </div>
        )}
      </div>

      {cards.length > 0 && (
        <div className={`cards-bar${isObserver ? " cards-bar--disabled" : ""}${revealed ? " cards-bar--disabled" : ""}`}>
          {cards.map((card) => (
            <div
              key={card}
              className={`card-value${myVote === card ? " card-value--selected" : ""}`}
              title={isObserver ? "Observers cannot vote" : revealed ? "Voting is locked" : card}
              onClick={() => handleVote(card)}
            >
              {card === "?" ? <span>&#128065;</span> : card}
            </div>
          ))}
        </div>
      )}

      {showBecomeOrganizer && (
        <BecomeOrganizerDialog
          sessionId={sessionId!}
          userId={userId.current}
          userName={userName}
          onClose={() => setShowBecomeOrganizer(false)}
        />
      )}

      {showBecomeSpy && (
        <BecomeSpyDialog
          sessionId={sessionId!}
          userId={userId.current}
          onClose={() => setShowBecomeSpy(false)}
        />
      )}

      {showEditCards && (
        <EditCardsDialog
          cards={cards}
          onSave={handleSaveCards}
          onClose={() => setShowEditCards(false)}
        />
      )}

      {showConfirmReset && (
        <div className="dialog-overlay">
          <div className="dialog-card">
            <h2>Reset Votes</h2>
            <p style={{ color: "var(--color-text)", marginBottom: "1rem" }}>Are you sure you want to clear all votes?</p>
            <div className="dialog-actions">
              <button type="button" onClick={() => setShowConfirmReset(false)}>Cancel</button>
              <button type="button" className="primary" onClick={() => { sendWs({ type: "reset_votes" }); setShowConfirmReset(false); }}>Yes, Reset</button>
            </div>
          </div>
        </div>
      )}

      {spyStats && (spyStats.avg !== null || spyStats.median !== null) && (
        <div className="spy-overlay">
          <span className="spy-overlay__label">&#128065;</span>
          {spyStats.avg !== null && (
            <span className="spy-overlay__stat"><span className="spy-overlay__key">Avg</span>{spyStats.avg.toFixed(1)}</span>
          )}
          {spyStats.median !== null && (
            <span className="spy-overlay__stat"><span className="spy-overlay__key">Med</span>{spyStats.median.toFixed(1)}</span>
          )}
        </div>
      )}
    </div>
  );
}

export default SessionPage;
