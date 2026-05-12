import { useState } from "react";
import "./CreateSessionDialog.css";

interface Props {
  sessionId: string;
  userId: string;
  onClose: () => void;
}

function BecomeSpyDialog({ sessionId, userId, onClose }: Props) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/sessions/${sessionId}/become-spy`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, user_id: userId }),
      });
      if (res.status === 401) { setError("Invalid password"); return; }
      if (res.status === 403) { setError("Spy mode is not enabled on this server"); return; }
      if (!res.ok) { setError("Request failed"); return; }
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
        <h2>Become Spy</h2>
        <form onSubmit={handleSubmit}>
          <div>
            <label>Spy Password</label>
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
              {loading ? "Confirming..." : "Confirm"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default BecomeSpyDialog;
