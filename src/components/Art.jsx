import React from "react";
import "../styles/Art.css";
import FadeInSection from "./FadeInSection";
import Sketch from "./Sketch";
import registry from "../sketches";
import { Link } from "react-router-dom";
import { art, artIntro, sketches } from "../data/site";

const Art = () => {
  const topArt = art.slice(0, 6);

  return (
    <div id="art">
      <div className="section-header">
        <span className="section-title">/ art</span>
        <Link to="/art" className="explore-link">
          Explore collection
        </Link>
      </div>
      {artIntro && (
        <FadeInSection delay="200ms">
          <div className="art-description">{artIntro}</div>
        </FadeInSection>
      )}
      <div className="sketch-grid">
        {sketches.map((piece, i) => (
          <FadeInSection key={piece.id} delay={(i + 1) * 100 + "ms"}>
            <Sketch sketch={registry[piece.id]} label={piece.title} />
            <div className="sketch-title">{piece.title}</div>
            <div className="sketch-caption">{piece.caption}</div>
          </FadeInSection>
        ))}
      </div>
      {topArt.length > 0 && (
        <div className="art-container">
          <div className="art-grid">
            {topArt.map((piece, i) => (
              <FadeInSection key={i} delay={(i + 1) * 100 + "ms"}>
                <div className="art-card">
                  <img
                    src={piece.src}
                    alt={piece.title}
                    className="art-image"
                  />
                </div>
              </FadeInSection>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default Art;
