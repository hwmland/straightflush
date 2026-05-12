import { useState } from "react";
import CreateSessionDialog from "../components/CreateSessionDialog";
import TakeSessionDialog from "../components/TakeSessionDialog";
import "./HomePage.css";

function HomePage() {
  const [showCreate, setShowCreate] = useState(false);
  const [showTake, setShowTake] = useState(false);

  return (
    <div className="home-page">
      <h1>StraightFlush</h1>
      <p>Planning Poker</p>
      <div className="home-page__buttons">
        <button className="primary" onClick={() => setShowCreate(true)}>
          Create Session
        </button>
        <button onClick={() => setShowTake(true)}>
          Take Session
        </button>
      </div>
      {showCreate && <CreateSessionDialog onClose={() => setShowCreate(false)} />}
      {showTake && <TakeSessionDialog onClose={() => setShowTake(false)} />}
    </div>
  );
}

export default HomePage;
