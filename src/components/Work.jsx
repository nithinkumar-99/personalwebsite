import FadeInSection from "./FadeInSection";
import { links, work } from "../data/site";

export default function Work() {
  return (
    <section id="work" className="section">
      <FadeInSection>
        <div className="section-head">
          <p className="section-index">02 / Work</p>
          <h2>Stories from the field.</h2>
          <p className="section-lead">
            I write about organizations using ElevenLabs through the Impact
            Program. These are four of them.
          </p>
        </div>
        <div className="work-list">
          {work.map((item) => (
            <a
              key={item.href}
              className="work-row"
              href={item.href}
              target="_blank"
              rel="noreferrer"
            >
              <span className="work-index">{item.index}</span>
              <span className="work-copy">
                <span className="work-title">{item.title}</span>
                <span className="work-detail">{item.detail}</span>
              </span>
              <span className="work-meta">
                <span>{item.place}</span>
                <span>{item.date}</span>
              </span>
            </a>
          ))}
        </div>
        <a className="text-link" href={links.writing} target="_blank" rel="noreferrer">
          All of the writing
        </a>
      </FadeInSection>
    </section>
  );
}
