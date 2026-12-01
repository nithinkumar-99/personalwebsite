import React from "react";
import "../styles/ArtGallery.css";
import FadeInSection from "./FadeInSection";
import { Link } from "react-router-dom";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import { art, artIntro } from "../data/site";

// The full art collection, on its own page at /art.
const ArtGallery = () => {
  return (
    <div className="art-gallery-page">
      <div className="section-header">
        <Link to="/" className="back-button" aria-label="Back to home">
          <ArrowBackRoundedIcon />
        </Link>
        <span className="section-title">
          <span className="section-slash">/</span>art gallery
        </span>
      </div>
      {artIntro && (
        <FadeInSection delay="200ms">
          <div className="gallery-description">{artIntro}</div>
        </FadeInSection>
      )}
      {art.length === 0 && (
        <div className="gallery-description">Nothing here yet.</div>
      )}
      <div className="gallery-grid">
        {art.map((piece, i) => (
          <FadeInSection key={piece.src} delay={(i + 1) * 100 + "ms"}>
            <figure className="gallery-card">
              <img
                src={piece.src}
                alt={piece.title}
                className="gallery-image"
                loading="lazy"
              />
              <figcaption className="gallery-caption">{piece.title}</figcaption>
            </figure>
          </FadeInSection>
        ))}
      </div>
    </div>
  );
};

export default ArtGallery;
