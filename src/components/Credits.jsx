import React from "react";
import "../styles/Credits.css";
import FadeInSection from "./FadeInSection";
import useNewYorkTime from "../hooks/useNewYorkTime";
import { links } from "../data/site";

const Credits = () => {
  const time = useNewYorkTime();

  return (
    <div id="contact">
      <FadeInSection>
        <a
          href={links.linkedin}
          className="signoff"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Say hi on LinkedIn"
        >
          say hi
          <span className="signoff-arrow" aria-hidden="true">
            ↗
          </span>
        </a>
        <div className="signoff-row">
          <div>
            New York <time dateTime={time.iso}>{time.label}</time>
          </div>
          <div className="signoff-links">
            <a href={links.linkedin} target="_blank" rel="noopener noreferrer">
              LinkedIn
            </a>
            <a href={links.github} target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
          </div>
        </div>
        <div className="ending-credits">
          Built by Nithin Kumar. Design adapted from{" "}
          <a
            href="https://github.com/gazijarin/Gazi-V2"
            target="_blank"
            rel="noopener noreferrer"
          >
            Gazi Jarin's Gazi-V2
          </a>
          .
        </div>
      </FadeInSection>
    </div>
  );
};

export default Credits;
