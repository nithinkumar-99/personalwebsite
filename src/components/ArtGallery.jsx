import React from "react";
import "../styles/ArtGallery.css";
import FadeInSection from "./FadeInSection";
import { Link } from "react-router-dom";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import { art, artIntro } from "../data/site";

const ArtGallery = () => {
  return (
    <div className="art-gallery-page">
      <div className="section-header">
        <Link to="/" className="back-button">
          <ArrowBackRoundedIcon />
        </Link>
        <span className="section-title">/ art gallery</span>
      </div>
      {artIntro && (
        <FadeInSection delay="200ms">
          <div className="gallery-description">{artIntro}</div>
        </FadeInSection>
      )}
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
    </div>
  );
};

export default ArtGallery;
