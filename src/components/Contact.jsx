import { links } from "../data/site";

export default function Contact() {
  return (
    <footer id="contact" className="close">
      <div className="close-inner">
        <p className="section-index">05</p>
        <h2>If you are building for people who need the technology more than they can pay for it, start with the writing.</h2>
        <div className="close-links">
          <a href={links.writing} target="_blank" rel="noreferrer">
            Writing
          </a>
          <a href={links.linkedin} target="_blank" rel="noreferrer">
            LinkedIn
          </a>
        </div>
        <p className="colophon">Nithin Kumar. New York.</p>
      </div>
    </footer>
  );
}
