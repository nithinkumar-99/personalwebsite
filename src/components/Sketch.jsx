import React, { useEffect, useRef, useState } from "react";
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
// only once for all of them. A failed download is forgotten, so the next
// sketch to near the screen tries again.
let p5Promise;
const loadP5 = () => {
  if (!p5Promise) {
    p5Promise = withoutTranslationRequests(() => import("../sketches/p5")).then(
      (module) => module.default,
      (error) => {
        p5Promise = undefined;
        throw error;
      }
    );
  }
  return p5Promise;
};

// Hosts one p5 sketch in a square box. `sketch(p, side, still)` sets p.setup
// and p.draw, and may set p.resized to redraw after the canvas changes size.
// `side()` is the current width of the box in CSS pixels. `still` is true for
// a visitor who has asked their device for less motion: the sketch should
// then show a finished picture rather than animate. The sketch only loops
// while it is on screen.
const Sketch = ({ sketch, label }) => {
  const hostRef = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    let instance = null;
    let ready = false;
    let loading = false;
    let cancelled = false;
    let onScreen = false;

    const side = () => Math.max(1, Math.round(host.clientWidth));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
      let P5;
      try {
        P5 = await loadP5();
      } catch {
        // The browser has already reported the failed download. Leave the
        // box empty and try again the next time it nears the screen.
        loading = false;
        return;
      }
      if (cancelled) return;
      P5.disableFriendlyErrors = true;
      new P5((p) => {
        instance = p;
        sketch(p, side, still);
        const setup = p.setup;
        p.setup = () => {
          try {
            setup();
          } catch (error) {
            // Most often a browser with WebGL turned off. p5 goes on to
            // call draw once setup returns, so leave it nothing to run.
            console.error(error);
            p.draw = () => {};
            p.noLoop();
            setFailed(true);
            return;
          }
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

  return (
    <div
      className="sketch"
      role={failed ? undefined : "img"}
      aria-label={failed ? undefined : label}
    >
      <div ref={hostRef} className="sketch-stage" />
      {failed && (
        <p className="sketch-failed">
          This sketch could not start in this browser.
        </p>
      )}
    </div>
  );
};

export default Sketch;
