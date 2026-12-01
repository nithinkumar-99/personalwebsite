import FadeInSection from "./FadeInSection";
import { path } from "../data/site";

export default function Experience() {
  return (
    <section id="path" className="section section-alt">
      <FadeInSection>
        <div className="section-head">
          <p className="section-index">03 / Path</p>
          <h2>Technology, then the way it reaches people.</h2>
        </div>
        <ol className="path-list">
          {path.map((item) => (
            <li key={`${item.years}-${item.role}`} className="path-row">
              <span className="path-years">{item.years}</span>
              <span className="path-org">{item.org}</span>
              <span className="path-role">
                <span>{item.role}</span>
                <span className="path-detail">{item.detail}</span>
              </span>
              <span className="path-place">{item.place}</span>
            </li>
          ))}
        </ol>
      </FadeInSection>
    </section>
  );
}
