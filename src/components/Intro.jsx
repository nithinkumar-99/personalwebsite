import React from "react";
import "../styles/Intro.css";
import { TypeAnimation } from "react-type-animation";
import LinkedInIcon from "@mui/icons-material/LinkedIn";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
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
        <h1 className="intro-title" aria-label="Hi, Nithin here.">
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
          <span className="intro-cursor" aria-hidden="true">|</span>
        </h1>
        <FadeInSection>
          <div className="intro-desc">
            MBA candidate at Columbia Business School in New York. I work on
            partnerships and product for the Impact Program at ElevenLabs. Most
            recently I mapped driving time to a hospital on every road in India.
          </div>
          <div className="intro-ctas">
            <a
              href={links.resume}
              className="intro-contact"
              target="_blank"
              rel="noopener noreferrer"
            >
              <DescriptionOutlinedIcon />
              {" Resume"}
            </a>
            <a
              href={links.linkedin}
              className="intro-contact"
              target="_blank"
              rel="noopener noreferrer"
            >
              <LinkedInIcon />
              {" Say hi!"}
            </a>
          </div>
        </FadeInSection>
      </div>
    </div>
  );
};

export default Intro;
