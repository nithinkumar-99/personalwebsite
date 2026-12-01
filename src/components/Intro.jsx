import React from "react";
import "../styles/Intro.css";
import { TypeAnimation } from "react-type-animation";
import LinkedInIcon from "@mui/icons-material/LinkedIn";
import FadeInSection from "./FadeInSection";
import AsciiPortrait from "./AsciiPortrait";
import useNewYorkTime from "../hooks/useNewYorkTime";
import { links } from "../data/site";

const Intro = () => {
  const time = useNewYorkTime();

  return (
    <div id="intro">
      <div className="intro-simulation">
        <div className="portrait-frame">
          <span className="corner corner-tl" />
          <span className="corner corner-tr" />
          <span className="corner corner-bl" />
          <span className="corner corner-br" />
          <AsciiPortrait />
        </div>
        <div className="portrait-caption">me, in ascii</div>
      </div>
      <div className="intro-block">
        <div className="intro-eyebrow">
          <span className="status-dot" aria-hidden="true" />
          <span>New York</span>
          <time dateTime={time.iso}>{time.label}</time>
        </div>
        <div className="intro-title">
          {"hi, "}
          <span className="intro-name">
            <TypeAnimation
              sequence={["nithin"]}
              wrapper="span"
              cursor={false}
              repeat={0}
            />
          </span>
          {" here."}
          <span className="intro-cursor">|</span>
        </div>
        <FadeInSection>
          <div className="intro-desc">
            MBA candidate at Columbia Business School in New York. I work on
            partnerships and product for the Impact Program at ElevenLabs. Most
            recently I built an AI trip planner for United Airlines with a team
            of classmates.
          </div>
          <div className="intro-actions">
            <a
              href={links.linkedin}
              className="intro-contact"
              target="_blank"
              rel="noopener noreferrer"
            >
              <LinkedInIcon />
              Say hi
            </a>
            <a
              href={links.github}
              className="intro-link"
              target="_blank"
              rel="noopener noreferrer"
            >
              github <span aria-hidden="true">↗</span>
            </a>
          </div>
        </FadeInSection>
      </div>
    </div>
  );
};

export default Intro;
