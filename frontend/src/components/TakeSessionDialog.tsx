import { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./CreateSessionDialog.css";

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

interface SessionInfo {
  id: string;
  name: string;
  organizer_name: string;
}

interface Props {
  onClose: () => void;
}

function TakeSessionDialog({ onClose }: Props) {
  const [password, setPassword] = useState("");
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [authenticated, setAuthenticated] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/sessions/list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.status === 401) { setError("Invalid password"); return; }
      if (!res.ok) { setError("Request failed"); return; }
      const data = await res.json();
      setSessions(data.sessions);
      setAuthenticated(true);
    } catch {
      setError("Connection error");
    } finally {
      setLoading(false);
    }
  };

  const handleTake = async (sessionId: string) => {
    setError("");
    setLoading(true);
    try {
      const userId = getOrCreateUserId();
      const userName = localStorage.getItem(STORAGE_KEY_USER_NAME) || "";
      const res = await fetch("/api/sessions/take", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, session_id: sessionId, user_id: userId, user_name: userName }),
      });
      if (!res.ok) { setError("Failed to take session"); return; }
      navigate(`/session/${sessionId}`);
    } catch {
      setError("Connection error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dialog-overlay">
      <div className="dialog-card">
        <h2>Take Session</h2>
        {!authenticated ? (
          <form onSubmit={handlePasswordSubmit}>
            <div>
              <label>Organizer Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoFocus
              />
            </div>
            {error && <p className="error-text">{error}</p>}
            <div className="dialog-actions">
              <button type="button" onClick={onClose} disabled={loading}>Cancel</button>
              <button type="submit" className="primary" disabled={loading}>
                {loading ? "Checking..." : "Continue"}
              </button>
            </div>
          </form>
        ) : (
          <>
            {sessions.length === 0 ? (
              <p className="take-session-empty">No sessions available</p>
            ) : (
              <div className="take-session-list">
                {sessions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="take-session-item"
                    onClick={() => handleTake(s.id)}
                    disabled={loading}
                  >
                    <span className="take-session-name">{s.name}</span>
                    <span className="take-session-organizer">{s.organizer_name || "No organizer"}</span>
                  </button>
                ))}
              </div>
            )}
            {error && <p className="error-text">{error}</p>}
            <div className="dialog-actions">
              <button type="button" onClick={onClose} disabled={loading}>Cancel</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default TakeSessionDialog;
