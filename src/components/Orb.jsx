import { useEffect, useRef } from "react";
import fragmentShader from "./orbShader";

const VERTEX_SHADER = `#version 300 es
in vec2 position;
out vec2 vUv;
void main() {
  vUv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0, 1);
}`;

// The orb's tones from dark to light, from the site's navy to a pale mint.
const COLORS = ["#0a192f", "#1b6f8a", "#64ffda", "#c9fff0"];

const toRgb = (hex) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

// Smooth noise that repeats in both directions, for the shader's texture.
const createNoise = (size = 256, cells = 32) => {
  const slopes = Array.from({ length: cells * cells }, () => {
    const angle = Math.random() * Math.PI * 2;
    return [Math.cos(angle), Math.sin(angle)];
  });
  const ease = (t) => t * t * (3 - 2 * t);
  const pixels = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [u, v] = [(x / size) * cells, (y / size) * cells];
      const [col, row] = [Math.floor(u), Math.floor(v)];
      const corner = (dx, dy) => {
        const [sx, sy] =
          slopes[((row + dy) % cells) * cells + ((col + dx) % cells)];
        return sx * (u - col - dx) + sy * (v - row - dy);
      };
      const top = corner(0, 0) + (corner(1, 0) - corner(0, 0)) * ease(u - col);
      const low = corner(0, 1) + (corner(1, 1) - corner(0, 1)) * ease(u - col);
      pixels[y * size + x] = 128 + 95 * (top + (low - top) * ease(v - row));
    }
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
    gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, createNoise()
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
  const animation = uniform("uAnimation");
  const input = uniform("uInputVolume");
  const output = uniform("uOutputVolume");
  return (seconds, flow, inner, outer) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(time, seconds);
    gl.uniform1f(animation, flow);
    gl.uniform1f(input, inner);
    gl.uniform1f(output, outer);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
};

// The ElevenLabs orb. `getLevel` returns how loud the voices are right now, from
// 0 to 1. The petals pull in and flow faster with it, and the ring behind the
// orb widens. The numbers follow the original's quiet and talking states.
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
    let flow = 0;
    let before = performance.now();

    const draw = (now) => {
      const passed = Math.min(0.1, Math.max(0, now - before) / 1000);
      before = now;
      level += (getLevel() - level) * (1 - Math.exp(-passed * 6));
      const outer = 0.3 + 0.6 * level;
      seconds += passed * 0.5;
      flow += passed * (0.1 + (1 - (outer - 1) ** 2) * 0.9);
      paint(seconds, flow, 0.7 * level, outer);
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
