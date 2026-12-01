import { useEffect, useState } from "react";
import { links } from "../data/site";

export default function NavBar() {
  const [onDark, setOnDark] = useState(true);

  useEffect(() => {
    const intro = document.getElementById("intro");
    const onScroll = () => {
      if (!intro) return;
      setOnDark(intro.getBoundingClientRect().bottom > 80);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={onDark ? "nav nav-on-dark" : "nav is-scrolled"}>
      <a className="nav-mark" href="#intro">
        Nithin Kumar
      </a>
      <nav className="nav-links" aria-label="Sections">
        <a href="#work">Work</a>
        <a href="#path">Path</a>
        <a href="#about">About</a>
      </nav>
      <a className="nav-ext" href={links.linkedin} target="_blank" rel="noreferrer">
        LinkedIn
      </a>
    </header>
  );
}
