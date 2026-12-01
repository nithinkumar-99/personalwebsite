import React, { useState } from "react";
import RobotGame from "./RobotGame";

// The "game mode" switch under the navbar, and the game it turns on.
const GameMode = () => {
  const [active, setActive] = useState(false);
  const [showInfo, setShowInfo] = useState(false);

  return (
    <>
      <div className="game-toggle-fixed">
        <div className="game-toggle-row">
          <button
            className={`game-toggle-btn${active ? " game-toggle-btn--on" : ""}`}
            onClick={(event) => {
              // Drop focus so the space bar jumps instead of pressing this.
              event.currentTarget.blur();
              setShowInfo(false);
              setActive((on) => !on);
            }}
            aria-pressed={active}
            title={active ? "Disable game mode" : "Enable game mode"}
          >
            <span className="game-toggle-dot" />
            game mode
          </button>
          {active && (
            <button
              className="game-info-btn"
              aria-label="How to play"
              onMouseEnter={() => setShowInfo(true)}
              onMouseLeave={() => setShowInfo(false)}
              onFocus={() => setShowInfo(true)}
              onBlur={() => setShowInfo(false)}
            >
              i
            </button>
          )}
        </div>
        {showInfo && active && (
          <div className="robot-game-info">
            <div className="robot-game-info-title">how to play</div>
            <div className="robot-game-info-row">
              <span className="robot-game-key">← →</span>
              <span>move</span>
            </div>
            <div className="robot-game-info-row">
              <span className="robot-game-key">space</span>
              <span>jump</span>
            </div>
            <div className="robot-game-info-row">
              <span className="robot-game-key">scroll</span>
              <span>explore</span>
            </div>
            <div className="robot-game-info-goal">
              collect your scattered brain cells
            </div>
          </div>
        )}
      </div>
      <RobotGame active={active} />
    </>
  );
};

export default GameMode;
