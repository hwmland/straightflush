import { useState } from "react";
import "./CreateSessionDialog.css";

interface Props {
  sessionId: string;
  userId: string;
  userName: string;
  onClose: () => void;
}

function BecomeOrganizerDialog({ sessionId, userId, userName, onClose }: Props) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/sessions/${sessionId}/become-organizer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, user_id: userId, user_name: userName }),
      });
      if (res.status === 401) {
        setError("Invalid password");
        return;
      }
      if (!res.ok) {
        setError("Request failed");
        return;
      }
      onClose();
    } catch {
      setError("Connection error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dialog-overlay">
      <div className="dialog-card">
        <h2>Become Organizer</h2>
        <form onSubmit={handleSubmit}>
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
            <button type="button" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="primary" disabled={loading}>
              {loading ? "Confirming..." : "Confirm"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default BecomeOrganizerDialog;
