import React, { useEffect } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import Intro from "./components/Intro";
import Experience from "./components/Experience";
import About from "./components/About";
import Projects from "./components/Projects";
import Art from "./components/Art";
import ArtGallery from "./components/ArtGallery";
import Credits from "./components/Credits";
import NavBar from "./components/NavBar";
import Ambient from "./components/Ambient";
import GameMode from "./components/GameMode";
import "./App.css";
import "./styles/Global.css";

const Home = () => (
  <>
    <Intro />
    <About />
    <Experience />
    <Projects />
    <Art />
    <Credits />
  </>
);

function App() {
  const { pathname } = useLocation();

  // On a page change, go to the section named in the address, or the top.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    const target = id ? document.getElementById(id) : null;
    if (target) target.scrollIntoView();
    else window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);

  return (
    <div className="App">
      <Ambient />
      <NavBar />
      {pathname === "/" && <GameMode />}
      <div id="content">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/art" element={<ArtGallery />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </div>
    </div>
  );
}

export default App;
