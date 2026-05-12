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

interface Props {
  onClose: () => void;
}

function CreateSessionDialog({ onClose }: Props) {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const creatorUserId = getOrCreateUserId();
      const creatorUserName = localStorage.getItem(STORAGE_KEY_USER_NAME) || "";
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, password, creator_user_id: creatorUserId, creator_user_name: creatorUserName }),
      });

      if (res.status === 401) {
        setError("Invalid password");
        return;
      }

      if (!res.ok) {
        setError("Failed to create session");
        return;
      }

      const data = await res.json();
      navigate(`/session/${data.id}`);
    } catch {
      setError("Connection error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dialog-overlay">
      <div className="dialog-card">
        <h2>Create Session</h2>
        <form onSubmit={handleSubmit}>
          <div>
            <label>Session Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
            />
          </div>
          <div>
            <label>Organizer Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          {error && <p className="error-text">{error}</p>}
          <div className="dialog-actions">
            <button type="button" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="primary" disabled={loading}>
              {loading ? "Creating..." : "Create"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateSessionDialog;
