import React from "react";
import "../styles/Intro.css";
import { TypeAnimation } from "react-type-animation";
import LinkedInIcon from "@mui/icons-material/LinkedIn";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import FadeInSection from "./FadeInSection";
import AsciiPortrait from "./AsciiPortrait";
import { links, spotlight } from "../data/site";

const openFor = (title) =>
  spotlight.find((project) => project.title === title)?.open || "#projects";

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
            MBA candidate at Columbia Business School in New York. I recently
            worked at ElevenLabs. I am curious about AI and work on interesting
            projects when I get the time, such as{" "}
            <a
              href={openFor("united trip planner")}
              target="_blank"
              rel="noopener noreferrer"
            >
              MVPs
            </a>
            ,{" "}
            <a
              href={openFor("all roads lead to india")}
              target="_blank"
              rel="noopener noreferrer"
            >
              data visualizations
            </a>
            , and <a href="#art">generative art</a>.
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
