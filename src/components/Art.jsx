import React from "react";
import "../styles/Art.css";
import FadeInSection from "./FadeInSection";
import { Link } from "react-router-dom";
import { art, artIntro } from "../data/site";

// A preview of the art collection. Nothing renders until there is art
// listed in data/site.js.
const Art = () => {
  if (!art.length) return null;
  const topArt = art.slice(0, 6);

  return (
    <div id="art">
      <div className="section-header">
        <span className="section-title">
          <span className="section-slash">/</span>art
        </span>
        <Link to="/art" className="explore-link">
          Explore collection
        </Link>
      </div>
      {artIntro && (
        <FadeInSection delay="200ms">
          <div className="art-description">{artIntro}</div>
        </FadeInSection>
      )}
      <div className="art-container">
        <div className="art-grid">
          {topArt.map((piece, i) => (
            <FadeInSection key={piece.src} delay={(i + 1) * 100 + "ms"}>
              <Link to="/art" className="art-card">
                <img
                  src={piece.src}
                  alt={piece.title}
                  className="art-image"
                  loading="lazy"
                />
              </Link>
            </FadeInSection>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Art;
