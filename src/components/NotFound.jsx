import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import "../styles/ArtGallery.css";

// Shown for any path the router does not know. Vercel serves the same page
// with a 404 status (see the build script and vercel.json).
const NotFound = () => {
  useEffect(() => {
    document.title = "Page not found · Nithin Kumar";
    return () => {
      document.title = "Nithin Kumar";
    };
  }, []);

  return (
    <div className="art-gallery-page">
      <div className="section-header">
        <Link to="/" className="back-button" aria-label="Back to the home page">
          <ArrowBackRoundedIcon />
        </Link>
        <h1 className="section-title">/ 404</h1>
      </div>
      <p className="gallery-description">
        There is nothing at this address. <Link to="/">Go back home.</Link>
      </p>
    </div>
  );
};

export default NotFound;
