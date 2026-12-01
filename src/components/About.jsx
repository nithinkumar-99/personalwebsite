import React from "react";
import "../styles/About.css";
import FadeInSection from "./FadeInSection";
import { stack } from "../data/site";

const About = () => {
  const one = (
    <p>
      I am an <b>MBA candidate</b> at{" "}
      <a href="https://business.columbia.edu/">Columbia Business School</a>,
      class of 2027, and I work on Impact at{" "}
      <a href="https://elevenlabs.io/">ElevenLabs</a>. Before New York I was
      at Sarvam, MSD, Stellaris Venture Partners, and Boston Consulting Group.
      I studied at IIT Bombay.
    </p>
  );
  const two = (
    <p>
      At Columbia I am a Kravis Scholar and Co-President of the student
      government, and I made the Dean's List in both semesters of my first
      year.
    </p>
  );

  return (
    <div id="about">
      <FadeInSection>
        <div className="section-header ">
          <span className="section-title">
            <span className="section-slash">/</span>about me
          </span>
        </div>
        <div className="about-content">
          <div className="about-description">
            {one}
            {"Here is what I have been building with lately:"}
            <ul className="tech-stack">
              {stack.map((techItem, i) => (
                <FadeInSection key={i} delay={(i + 1) * 100 + "ms"}>
                  <li>{techItem}</li>
                </FadeInSection>
              ))}
            </ul>
            {two}
          </div>
          <div className="about-image">
            <img alt="Nithin Kumar" src={"/assets/me.jpg"} />
          </div>
        </div>
      </FadeInSection>
    </div>
  );
};

export default About;
