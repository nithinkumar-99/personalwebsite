import React, { useEffect, useRef } from "react";

// Page atmosphere: a film grain layer, and a soft light that follows the
// cursor. The light only runs for a mouse or trackpad, and stays off when
// the visitor has asked for reduced motion.
const Ambient = () => {
  const light = useRef(null);

  useEffect(() => {
    const el = light.current;
    if (!el || !window.matchMedia) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!fine.matches || still.matches) return;

    let frame = 0;
    let x = 0;
    let y = 0;

    const paint = () => {
      frame = 0;
      el.style.setProperty("--sx", `${x}px`);
      el.style.setProperty("--sy", `${y}px`);
      el.classList.add("is-on");
    };

    const onMove = (event) => {
      x = event.clientX;
      y = event.clientY;
      if (!frame) frame = requestAnimationFrame(paint);
    };

    const onLeave = () => el.classList.remove("is-on");

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <>
      <div className="spotlight" ref={light} aria-hidden="true" />
      <div className="grain" aria-hidden="true" />
    </>
  );
};

export default Ambient;
