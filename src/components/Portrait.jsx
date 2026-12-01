import React, { Component, Suspense, lazy, useCallback, useState } from "react";
import AsciiPortrait from "./AsciiPortrait";
import { calculateSize } from "./portraitData";

// Shows the 3D portrait where WebGL is available and the flat one elsewhere.
// three.js is only downloaded when the 3D portrait is used. Add ?portrait=2d
// to the address to see the flat portrait.
const AsciiPortrait3D = lazy(() => import("./AsciiPortrait3D"));

const canUse3D = () => {
  if (new URLSearchParams(window.location.search).get("portrait") === "2d") {
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
};

// Catches a failed download of the 3D portrait.
class Fallback extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <AsciiPortrait /> : this.props.children;
  }
}

// Holds the portrait's place while three.js loads.
const Placeholder = () => {
  const size = calculateSize(window.innerWidth);
  return <div style={{ width: `${size}px`, height: `${size}px` }} />;
};

const Portrait = () => {
  const [use3D, setUse3D] = useState(canUse3D);
  const showFlat = useCallback(() => setUse3D(false), []);

  if (!use3D) return <AsciiPortrait />;

  return (
    <Fallback>
      <Suspense fallback={<Placeholder />}>
        <AsciiPortrait3D onError={showFlat} />
      </Suspense>
    </Fallback>
  );
};

export default Portrait;
