import { useEffect, useRef, useState } from "react";
import FrostField from "./FrostField";
import Mast from "./Mast";
import { work } from "../data/site";

export default function Intro() {
  const rootRef = useRef(null);
  const solidRef = useRef(null);
  const lensRef = useRef(null);
  const pointerRef = useRef(null);
  const [interactive, setInteractive] = useState(false);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setInteractive(fine.matches && !reduce.matches);
    update();
    fine.addEventListener("change", update);
    reduce.addEventListener("change", update);
    return () => {
      fine.removeEventListener("change", update);
      reduce.removeEventListener("change", update);
    };
  }, []);

  function onMove(event) {
    if (!interactive || !rootRef.current) return;
    const rect = rootRef.current.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    pointerRef.current = { x, y };
    if (solidRef.current) {
      solidRef.current.style.setProperty("--mx", `${x}px`);
      solidRef.current.style.setProperty("--my", `${y}px`);
    }
    if (lensRef.current) {
      lensRef.current.style.opacity = "1";
      lensRef.current.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
    }
  }

  function onLeave() {
    pointerRef.current = null;
    if (lensRef.current) lensRef.current.style.opacity = "0";
  }

  return (
    <section
      id="intro"
      ref={rootRef}
      className={interactive ? "intro is-interactive" : "intro is-still"}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
    >
      <FrostField pointerRef={pointerRef} />
      <div className="hero-veil" aria-hidden="true" />
      <div className="hero-top">
        <span>New York</span>
        <span>Columbia MBA, 2027</span>
        <span>ElevenLabs</span>
      </div>
      <div className="hero-stack">
        <div className="hero-layer hero-ghost">
          <Mast />
        </div>
        {interactive && (
          <div className="hero-layer hero-solid" ref={solidRef} aria-hidden="true">
            <Mast />
          </div>
        )}
        {interactive && <div className="lens" ref={lensRef} aria-hidden="true" />}
      </div>
      <div className="hero-bottom">
        {interactive && <p className="hero-hint">Move across the name.</p>}
        <div className="hero-index">
          {work.map((item) => (
            <a
              key={item.href}
              className="hero-card"
              href={item.href}
              target="_blank"
              rel="noreferrer"
            >
              <span className="hero-card-index">{item.index}</span>
              <span className="hero-card-title">{item.title}</span>
              <span className="hero-card-meta">
                <span>{item.place}</span>
                <span>{item.date}</span>
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
