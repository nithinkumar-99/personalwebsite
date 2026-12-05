import React from "react";
import "../styles/About.css";
import FadeInSection from "./FadeInSection";

const About = () => {
  return (
    <div id="about">
      <FadeInSection>
        <div className="section-header ">
          <span className="section-title">/ about me</span>
        </div>
        <div className="about-content">
          <div className="about-description">
            <p>
              I am an <b>MBA candidate</b> at
              <a href="https://business.columbia.edu/"> Columbia Business School</a>,
              class of 2027. I am a Kravis Scholar and Co-President of the
              student government, and I made the Dean's List in both semesters
              of my first year. I work on partnerships and product for the
              Impact Program at
              <a href="https://elevenlabs.io/"> ElevenLabs</a>.
            </p>
            <p>
              Before New York I was at Sarvam, MSD, Stellaris Venture Partners,
              and Boston Consulting Group. I studied at IIT Bombay.
            </p>
            <p>
              The United trip planner is TypeScript, React, and Tailwind. This
              site is JavaScript, React, Vite, and Bootstrap.
            </p>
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
