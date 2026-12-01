import React from "react";
import "../styles/Intro.css";
import { TypeAnimation } from "react-type-animation";
import LinkedInIcon from "@mui/icons-material/LinkedIn";
import FadeInSection from "./FadeInSection";
import AsciiPortrait from "./AsciiPortrait";
import { links } from "../data/site";

const Intro = () => {
  return (
    <div id="intro">
      <div className="intro-simulation">
        <AsciiPortrait />
      </div>
      <div className="intro-block">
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
          <a
            href={links.linkedin}
            className="intro-contact"
            target="_blank"
            rel="noopener noreferrer"
          >
            <LinkedInIcon />
            {" Say hi!"}
          </a>
        </FadeInSection>
      </div>
    </div>
  );
};

export default Intro;
