import React, { useEffect, useRef } from "react";
import "../styles/Sketch.css";

// As it loads, p5 2 asks for its error messages in the visitor's language,
// first from ./<language>.json on this site and then from a public CDN.
// Neither has them (processing/p5.js#9417), and those messages are turned off
// here anyway. Answering the first request with an empty list stops both.
// Remove this once p5 no longer makes the request.
const withoutTranslationRequests = (load) => {
  const real = window.fetch;
  const patched = (input, options) =>
    typeof input === "string" && /^\.\/[\w-]+\.json$/.test(input)
      ? Promise.resolve(new Response("{}"))
      : real.call(window, input, options);
  window.fetch = patched;
  return load().finally(() => {
    if (window.fetch === patched) window.fetch = real;
  });
};

// p5 is large, so it is fetched only when a sketch nears the screen, and
// only once for all of them.
let p5Promise;
const loadP5 = () => {
  if (!p5Promise) {
    p5Promise = withoutTranslationRequests(() => import("../sketches/p5")).then(
      (module) => module.default
    );
  }
  return p5Promise;
};

// Hosts one p5 sketch in a square box. `sketch(p, side)` sets p.setup and
// p.draw, and may set p.resized to redraw after the canvas changes size.
// `side()` is the current width of the box in CSS pixels. The sketch only
// loops while it is on screen.
const Sketch = ({ sketch, label }) => {
  const hostRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    let instance = null;
    let ready = false;
    let loading = false;
    let cancelled = false;
    let onScreen = false;

    const side = () => Math.max(1, Math.round(host.clientWidth));

    const sync = () => {
      if (!ready) return;
      if (onScreen && !document.hidden) instance.loop();
      else instance.noLoop();
    };

    const fit = () => {
      if (!ready || instance.width === side()) return;
      instance.resizeCanvas(side(), side());
      instance.resized?.();
    };

    const start = async () => {
      if (loading) return;
      loading = true;
      const P5 = await loadP5();
      if (cancelled) return;
      P5.disableFriendlyErrors = true;
      new P5((p) => {
        // p5 can run setup before the constructor returns.
        instance = p;
        sketch(p, side);
        const setup = p.setup;
        p.setup = () => {
          setup();
          ready = true;
          fit();
          sync();
        };
      }, host);
    };

    const watcher = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        if (onScreen) start();
        sync();
      },
      { rootMargin: "200px" }
    );
    watcher.observe(host);
    const resizer = new ResizeObserver(fit);
    resizer.observe(host);
    document.addEventListener("visibilitychange", sync);

    return () => {
      cancelled = true;
      watcher.disconnect();
      resizer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      instance?.remove();
    };
  }, [sketch]);

  return <div ref={hostRef} className="sketch" role="img" aria-label={label} />;
};

export default Sketch;
