import React from "react";
import "../styles/Credits.css";
import FadeInSection from "./FadeInSection";

const Credits = () => {
  return (
    <FadeInSection>
      <div id="credits">
        <div className="ending-credits">
          <div>Built by Nithin Kumar.</div>
          <div>
            Design adapted from{" "}
            <a
              href="https://github.com/gazijarin/Gazi-V2"
              target="_blank"
              rel="noopener noreferrer"
            >
              Gazi Jarin's Gazi-V2
            </a>
            .
          </div>
        </div>
      </div>
    </FadeInSection>
  );
};

export default Credits;
