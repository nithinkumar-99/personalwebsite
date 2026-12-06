import React, { Suspense, lazy, useState } from "react";
import Intro from "./components/Intro";
import Experience from "./components/Experience";
import About from "./components/About";
import Projects from "./components/Projects";
import Art from "./components/Art";
import ArtGallery from "./components/ArtGallery";
import Credits from "./components/Credits";
import NavBar from "./components/NavBar";
import SidebarNav from "./components/SidebarNav";
import RobotGame from "./components/RobotGame";
import { Routes, Route, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { siteUrl as SITE_URL } from "./data/site";
import "./App.css";
import "./styles/Global.css";
import "./styles/RobotGame.css";

const Voices = lazy(() => import("./components/Voices"));
const Roads = lazy(() => import("./components/Roads"));
const NotFound = lazy(() => import("./components/NotFound"));

function App() {
  const { pathname } = useLocation();
  const [gameActive, setGameActive] = useState(false);
  const [showGameInfo, setShowGameInfo] = useState(false);

  // A link such as /#about loads the page before the section exists, so the
  // browser cannot scroll to it. Do that here once the page is in place.
  // index.html names the home page as canonical. Point it at the page
  // actually shown, so /voices and the rest are not read as copies of it.
  useEffect(() => {
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.href = SITE_URL + pathname.replace(/^\//, "");
  }, [pathname]);

  useEffect(() => {
    const id = window.location.hash.slice(1);
    const section = id && document.getElementById(id);
    if (section) section.scrollIntoView({ behavior: "instant" });
    else window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="App">
      <NavBar />
      <div className="game-toggle-fixed">
        <div className="game-toggle-row">
          <button
            className={`game-toggle-btn${gameActive ? " game-toggle-btn--on" : ""}`}
            onClick={(event) => {
              // Drop focus so the space bar jumps instead of pressing this.
              event.currentTarget.blur();
              setGameActive((a) => !a);
            }}
            title={gameActive ? "Disable game mode" : "Enable game mode"}
          >
            <span className="game-toggle-dot" />
            game mode
          </button>
          {gameActive && (
            <button
              className="game-info-btn"
              onMouseEnter={() => setShowGameInfo(true)}
              onMouseLeave={() => setShowGameInfo(false)}
            >
              i
            </button>
          )}
        </div>
        {showGameInfo && gameActive && (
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
            <div className="robot-game-info-goal">collect your scattered brain cells</div>
          </div>
        )}
      </div>
      <SidebarNav />
      <RobotGame active={gameActive} />
      <div id="content">
        <Routes>
          <Route
            path="/"
            element={
              <>
                <Intro />
                <About />
                <Experience />
                <Projects />
                <Art />
                <Credits />
              </>
            }
          />
          <Route path="/art" element={<ArtGallery />} />
          <Route
            path="/voices"
            element={
              <Suspense fallback={null}>
                <Voices />
              </Suspense>
            }
          />
          <Route
            path="/roads"
            element={
              <Suspense fallback={null}>
                <Roads />
              </Suspense>
            }
          />
          <Route
            path="*"
            element={
              <Suspense fallback={null}>
                <NotFound />
              </Suspense>
            }
          />
        </Routes>
      </div>
    </div>
  );
}

export default App;
