import React from "react";
import "../styles/Art.css";
import "../styles/ArtGallery.css";
import FadeInSection from "./FadeInSection";
import Sketch from "./Sketch";
import registry from "../sketches";
import { Link } from "react-router-dom";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import { art, artIntro, sketches } from "../data/site";

const ArtGallery = () => {
  return (
    <div className="art-gallery-page">
      <div className="section-header">
        <Link to="/#art" className="back-button" aria-label="Back to the art section">
          <ArrowBackRoundedIcon />
        </Link>
        <h1 className="section-title">/ art gallery</h1>
      </div>
      {artIntro && (
        <FadeInSection delay="200ms">
          <div className="gallery-description">{artIntro}</div>
        </FadeInSection>
      )}
      {sketches.map((piece) => (
        <FadeInSection key={piece.id}>
          <div className="sketch-row">
            <Sketch sketch={registry[piece.id]} label={piece.title} />
            <div>
              <div className="sketch-title">{piece.title}</div>
              <div className="sketch-note">{piece.note}</div>
            </div>
          </div>
        </FadeInSection>
      ))}
      {art.length > 0 && (
        <div className="gallery-grid">
          {art.map((piece, i) => (
            <FadeInSection key={i} delay={(i + 1) * 100 + "ms"}>
              <div className="gallery-card">
                <img
                  src={piece.src}
                  alt={piece.title}
                  className="gallery-image"
                />
              </div>
            </FadeInSection>
          ))}
        </div>
      )}
    </div>
  );
};

export default ArtGallery;
