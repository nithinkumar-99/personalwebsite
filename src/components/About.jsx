import FadeInSection from "./FadeInSection";
import { facts } from "../data/site";

export default function About() {
  return (
    <section id="about" className="section">
      <FadeInSection>
        <div className="about-grid">
          <div>
            <p className="section-index">04 / About</p>
            <h2>Columbia, and IIT Bombay before that.</h2>
            <p className="about-copy">
              I am an MBA candidate at Columbia Business School, class of 2027.
              I am Co-President of the student government with Myria Chen.
              Columbia named me a Kravis Scholar, and I made the Dean's List in
              both semesters of my first year.
            </p>
            <p className="about-copy">
              I studied at IIT Bombay from 2016 to 2020. The jobs before New
              York were Sarvam, MSD, Stellaris, and BCG.
            </p>
          </div>
          <dl className="facts">
            {facts.map(([label, value]) => (
              <div key={label} className="fact">
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </FadeInSection>
    </section>
  );
}
