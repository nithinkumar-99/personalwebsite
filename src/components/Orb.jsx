import { useEffect, useRef } from "react";
import fragmentShader from "./orbShader";

const VERTEX_SHADER = `#version 300 es
in vec2 position;
out vec2 vUv;
void main() {
  vUv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0, 1);
}`;

// The orb's tones from dark to light, from the site's navy to its mint.
const COLORS = ["#0a192f", "#1b4965", "#2ec4b6", "#8dffe5"];

// How fast the orb's pattern drifts when quiet, and how much faster at full
// volume.
const DRIFT = 0.6;
const RUSH = 3;

const toRgb = (hex) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

// One row of smooth noise that repeats. The shader reads the widths of its
// color bands from it.
const createNoise = (width = 256, cells = 32) => {
  const slopes = Array.from({ length: cells }, () => Math.random() * 2 - 1);
  const pixels = new Uint8Array(width * 4);
  for (let x = 0; x < width; x++) {
    const cell = Math.floor((x / width) * cells);
    const t = (x / width) * cells - cell;
    const ease = t * t * (3 - 2 * t);
    const from = slopes[cell] * t;
    const to = slopes[(cell + 1) % cells] * (t - 1);
    pixels.fill(128 + 130 * (from + (to - from) * ease), x * 4, x * 4 + 4);
  }
  return pixels;
};

// Returns a function that draws the orb at a moment in time, or null when the
// browser can't run the shader.
const createPainter = (canvas) => {
  const gl = canvas.getContext("webgl2", { depth: false, stencil: false });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX_SHADER],
    [gl.FRAGMENT_SHADER, fragmentShader],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "position");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, 1, -1, -1, 1, 1, 1, -1]),
    gl.STATIC_DRAW
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(
    gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, createNoise()
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

  const uniform = (name) => gl.getUniformLocation(program, name);
  gl.uniform1i(uniform("uPerlinTexture"), 0);
  gl.uniform1fv(
    uniform("uOffsets"),
    Array.from({ length: 7 }, () => Math.random() * Math.PI * 2)
  );
  gl.uniform3fv(uniform("uColors"), COLORS.flatMap(toRgb));

  const time = uniform("uTime");
  return (seconds) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(time, seconds);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
};

// The ElevenLabs orb. `getLevel` returns how loud the voice is right now, from
// 0 to 1. The pattern speeds up with it, and the ring behind the orb widens.
export default function Orb({ getLevel }) {
  const canvasRef = useRef(null);
  const ringRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const paint = createPainter(canvas);
    // Without the shader, the gradient in the stylesheet shows instead.
    if (!paint) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const side = Math.round(
      canvas.offsetWidth * Math.min(2, window.devicePixelRatio || 1)
    );
    canvas.width = side;
    canvas.height = side;

    let frame;
    let level = 0;
    let seconds = Math.random() * 100;
    let before = performance.now();

    const draw = (now) => {
      const passed = Math.min(0.1, Math.max(0, now - before) / 1000);
      before = now;
      level += (getLevel() - level) * (1 - Math.exp(-passed * 6));
      seconds += passed * (DRIFT + RUSH * level);
      paint(seconds);
      ringRef.current.style.transform = `scale(${1 + 0.16 * level})`;
      if (!still) frame = requestAnimationFrame(draw);
    };
    draw(before);

    return () => cancelAnimationFrame(frame);
  }, [getLevel]);

  return (
    <div className="orb" aria-hidden="true">
      <div className="orb-ring" ref={ringRef} />
      <div className="orb-glass">
        <canvas ref={canvasRef} />
      </div>
    </div>
  );
}
