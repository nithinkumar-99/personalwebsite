import React, { useEffect, useRef, useState } from "react";
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Group,
  LinearFilter,
  NoColorSpace,
  PerspectiveCamera,
  Points,
  Quaternion,
  Scene,
  ShaderMaterial,
  Vector3,
  WebGLRenderer,
} from "three";
import { CHARS, calculateSize, gridFor, loadPortrait } from "./portraitData";

// The same portrait as AsciiPortrait, with depth. Every character sits on a
// relief of the face, the head turns toward the pointer, the characters part
// around the pointer, and a click or tap scatters them before they reform.

// How the scene is set up. Sizes are shares of the portrait's size.
//   bleed    extra canvas around the portrait, so scattered characters are
//            not cut off at its edge
//   fov      camera angle; a small angle keeps the resting view flat
//   depth    distance from the back of the relief to the front
//   turn     how far the head turns sideways toward the pointer, in radians
//   nod      how far it tilts up and down
//   sway     slow idle movement, so the depth shows without a pointer
//   reach    radius of the area the pointer pushes apart
//   scatter  strength of the burst on click
const VIEW = {
  bleed: 0.25,
  fov: 16,
  depth: 0.34,
  turn: 0.5,
  nod: 0.3,
  sway: 0.05,
  reach: 0.2,
  scatter: 0.045,
};

const STEP = 1000 / 60; // milliseconds per step of the motion

const GLYPHS = CHARS.slice(1); // the space is never drawn

const vertexShader = /* glsl */ `
  attribute vec3 aColor;
  attribute float aAlpha;
  attribute float aGlyph;
  uniform float uPointSize;
  uniform float uDistance;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vGlyph;

  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uPointSize * uDistance / -mv.z;
    vColor = aColor;
    vAlpha = aAlpha;
    vGlyph = aGlyph;
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform float uGlyphs;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vGlyph;

  void main() {
    vec2 uv = vec2((vGlyph + gl_PointCoord.x) / uGlyphs, 1.0 - gl_PointCoord.y);
    float alpha = texture2D(uAtlas, uv).a * vAlpha;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(vColor, alpha);
  }
`;

const smooth = (edge0, edge1, value) => {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

// The characters are drawn once into a strip, at the size they appear on
// screen, and each point shows one cell of that strip.
const buildAtlas = (fontPx) => {
  const cell = Math.ceil(fontPx * 1.5);
  const canvas = document.createElement("canvas");
  canvas.width = cell * GLYPHS.length;
  canvas.height = cell;
  const ctx = canvas.getContext("2d");
  ctx.font = `500 ${fontPx}px "Geist Mono", ui-monospace, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff";
  GLYPHS.forEach((glyph, i) => {
    ctx.fillText(glyph, (i + 0.5) * cell, cell / 2);
  });

  const texture = new CanvasTexture(canvas);
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = NoColorSpace;
  return { texture, cell };
};

// Wait for the portrait's font, but not for long.
const fontReady = () =>
  Promise.race([
    document.fonts
      ? document.fonts.load('500 12px "Geist Mono"', GLYPHS.join("")).catch(() => {})
      : Promise.resolve(),
    new Promise((resolve) => setTimeout(resolve, 1500)),
  ]);

const startScene = ({ canvas, wrap, raw, size, view }) => {
  // Drawn at twice the screen resolution or more, which keeps characters this
  // small sharp while they move.
  const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 2), 3);
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const { fontSize } = gridFor(size);

  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false });
  renderer.setPixelRatio(dpr);
  renderer.setSize(view, view, false);
  renderer.setClearColor(0x000000, 0);

  // One unit is one CSS pixel on the plane through the middle of the relief.
  const distance = view / 2 / Math.tan((VIEW.fov * Math.PI) / 360);
  const camera = new PerspectiveCamera(VIEW.fov, 1, distance * 0.2, distance * 3);
  camera.position.z = distance;

  const count = raw.length;
  const position = new Float32Array(count * 3);
  const target = new Float32Array(count * 3);
  const velocity = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const glyph = new Float32Array(count);
  const alpha = new Float32Array(count);
  const baseAlpha = new Float32Array(count);
  const delay = new Float32Array(count);
  const shimmer = new Float32Array(count);

  raw.forEach((p, i) => {
    const j = i * 3;
    target[j] = p.x - size / 2;
    target[j + 1] = size / 2 - p.y;
    target[j + 2] = (p.depth - 0.5) * size * VIEW.depth;
    const spread = still ? 0 : 400;
    position[j] = target[j] + (Math.random() - 0.5) * spread;
    position[j + 1] = target[j + 1] + (Math.random() - 0.5) * spread;
    position[j + 2] = target[j + 2] + (Math.random() - 0.5) * spread;
    color[j] = p.rgb[0] / 255;
    color[j + 1] = p.rgb[1] / 255;
    color[j + 2] = p.rgb[2] / 255;
    glyph[i] = p.charIndex - 1;
    baseAlpha[i] = p.alpha;
    delay[i] = still ? 0 : Math.random() * 0.4;
    shimmer[i] = Math.random() * Math.PI * 2;
  });

  const geometry = new BufferGeometry();
  const positionAttr = new BufferAttribute(position, 3);
  const alphaAttr = new BufferAttribute(alpha, 1);
  geometry.setAttribute("position", positionAttr);
  geometry.setAttribute("aAlpha", alphaAttr);
  geometry.setAttribute("aColor", new BufferAttribute(color, 3));
  geometry.setAttribute("aGlyph", new BufferAttribute(glyph, 1));

  const atlas = buildAtlas(fontSize * dpr);
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uAtlas: { value: atlas.texture },
      uGlyphs: { value: GLYPHS.length },
      uPointSize: { value: atlas.cell },
      uDistance: { value: distance },
    },
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });

  const points = new Points(geometry, material);
  points.frustumCulled = false;
  const group = new Group();
  group.add(points);
  const scene = new Scene();
  scene.add(group);

  // Pointer state. `turn` and `nod` run from -1 to 1 across the window.
  const pointer = { x: 0, y: 0, turn: 0, nod: 0, over: false };
  const hover = { x: 0, y: 0, active: false };
  const eye = new Vector3();
  const through = new Vector3();
  const unturn = new Quaternion();
  let burst = 0;
  let visible = true;

  // Where the pointer meets the plane through the middle of the relief, in
  // the portrait's own coordinates (which turn with it).
  const locate = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width - 0.5) * view;
    const y = (0.5 - (clientY - rect.top) / rect.height) * view;
    unturn.copy(group.quaternion).invert();
    eye.set(0, 0, distance).applyQuaternion(unturn);
    through.set(x, y, 0).applyQuaternion(unturn);
    const span = through.z - eye.z;
    const t = Math.abs(span) < 1e-6 ? 1 : -eye.z / span;
    return {
      x: eye.x + (through.x - eye.x) * t,
      y: eye.y + (through.y - eye.y) * t,
    };
  };

  const onPointerMove = (e) => {
    if (e.pointerType === "touch") return;
    const rect = wrap.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.turn = Math.max(-1, Math.min(1, (e.clientX - cx) / (window.innerWidth / 2)));
    pointer.nod = Math.max(-1, Math.min(1, (e.clientY - cy) / (window.innerHeight / 2)));
    pointer.over =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
  };

  const onPointerLeave = () => {
    pointer.turn = 0;
    pointer.nod = 0;
    pointer.over = false;
  };

  // A click or tap pushes every character away from that spot. The pull
  // back to the portrait is weak at first, so they drift before reforming.
  const onPointerDown = (e) => {
    const hit = locate(e.clientX, e.clientY);
    for (let i = 0; i < count; i++) {
      const j = i * 3;
      const dx = position[j] - hit.x;
      const dy = position[j + 1] - hit.y;
      const dz = position[j + 2] + size * 0.1;
      const dist = Math.hypot(dx, dy, dz) || 1;
      const near = 0.3 + 0.7 * Math.exp(-dist / (size * 0.3));
      const push = size * VIEW.scatter * near * (0.5 + Math.random());
      velocity[j] += (dx / dist) * push + (Math.random() - 0.5) * push * 0.6;
      velocity[j + 1] += (dy / dist) * push + (Math.random() - 0.5) * push * 0.6;
      velocity[j + 2] += (dz / dist) * push + (Math.random() - 0.5) * push;
    }
    burst = 1;
  };

  window.addEventListener("pointermove", onPointerMove);
  document.documentElement.addEventListener("pointerleave", onPointerLeave);
  window.addEventListener("blur", onPointerLeave);
  wrap.addEventListener("pointerdown", onPointerDown);

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
  });
  observer.observe(wrap);

  const reach = size * VIEW.reach;
  const fadeFrom = size * 0.2;
  const fadeTo = size * 0.5;
  const startTime = performance.now();
  let frame;
  let last = startTime;
  let owed = 0;

  // One step of the motion. Steps run 60 times a second whatever the
  // screen's refresh rate is, so the portrait moves at the same speed
  // everywhere.
  const step = (elapsed) => {
    // Turn the head toward the pointer, with a slow sway on top.
    const swayY = still ? 0 : Math.sin(elapsed * 0.7) * VIEW.sway;
    const swayX = still ? 0 : Math.sin(elapsed * 0.5 + 1) * VIEW.sway * 0.6;
    group.rotation.y += (pointer.turn * VIEW.turn + swayY - group.rotation.y) * 0.08;
    group.rotation.x += (pointer.nod * VIEW.nod + swayX - group.rotation.x) * 0.08;

    if (pointer.over) {
      const hit = locate(pointer.x, pointer.y);
      if (hover.active) {
        hover.x += (hit.x - hover.x) * 0.15;
        hover.y += (hit.y - hover.y) * 0.15;
      } else {
        hover.x = hit.x;
        hover.y = hit.y;
        hover.active = true;
      }
    } else {
      hover.active = false;
    }

    burst *= 0.97;
    const loose = 1 - 0.9 * burst;

    for (let i = 0; i < count; i++) {
      const j = i * 3;
      const time = elapsed - delay[i];
      if (time < 0) {
        alpha[i] = 0;
        continue;
      }

      const fadeProgress = Math.min(time / 1.5, 1);
      const easedFade = 1 - Math.pow(1 - fadeProgress, 2);
      const active = hover.active || time < 3.0 || burst > 0.02;
      const shimmerVal = active && !still ? Math.sin(elapsed * 2 + shimmer[i]) * 0.1 : 0;
      let a = Math.max(0, baseAlpha[i] * easedFade + shimmerVal);

      const moveProgress = Math.min(time / 2.5, 1);
      const easedMove = 1 - Math.pow(1 - moveProgress, 3);

      if (hover.active) {
        const dx = position[j] - hover.x;
        const dy = position[j + 1] - hover.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < reach && dist > 0) {
          const force = (1 - dist / reach) * 4;
          velocity[j] += (dx / dist) * force;
          velocity[j + 1] += (dy / dist) * force;
          velocity[j + 2] += force * 0.6;
        }
      }

      const dx = target[j] - position[j];
      const dy = target[j + 1] - position[j + 1];
      const dz = target[j + 2] - position[j + 2];
      const pull = (0.01 + easedMove * 0.08) * loose;
      velocity[j] += dx * pull;
      velocity[j + 1] += dy * pull;
      velocity[j + 2] += dz * pull;

      if (active) {
        if (!still) {
          velocity[j] += Math.sin(elapsed * 0.5 + target[j + 1] * 0.1) * 0.15;
          velocity[j + 1] += Math.cos(elapsed * 0.5 + target[j] * 0.1) * 0.15;
        }
        velocity[j] *= 0.92;
        velocity[j + 1] *= 0.92;
        velocity[j + 2] *= 0.92;
      } else {
        // Rapidly settle when inactive
        velocity[j] *= 0.85;
        velocity[j + 1] *= 0.85;
        velocity[j + 2] *= 0.85;
      }

      position[j] += velocity[j];
      position[j + 1] += velocity[j + 1];
      position[j + 2] += velocity[j + 2];

      // Characters fade as they travel, so none is cut off at the canvas edge.
      const away = Math.sqrt(dx * dx + dy * dy + dz * dz);
      a *= 1 - smooth(fadeFrom, fadeTo, away);
      alpha[i] = Math.min(1, a);
    }
  };

  const draw = () => {
    frame = requestAnimationFrame(draw);
    const now = performance.now();
    owed += Math.min(now - last, 100);
    last = now;
    if (!visible) {
      owed = 0;
      return;
    }

    const steps = Math.round(owed / STEP);
    if (!steps) return;
    owed -= steps * STEP;
    const elapsed = (now - startTime) / 1000;
    for (let i = 0; i < steps; i++) step(elapsed);

    positionAttr.needsUpdate = true;
    alphaAttr.needsUpdate = true;
    renderer.render(scene, camera);
  };

  draw();

  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    window.removeEventListener("pointermove", onPointerMove);
    document.documentElement.removeEventListener("pointerleave", onPointerLeave);
    window.removeEventListener("blur", onPointerLeave);
    wrap.removeEventListener("pointerdown", onPointerDown);
    geometry.dispose();
    material.dispose();
    atlas.texture.dispose();
    renderer.dispose();
  };
};

// `onError` is called when the scene cannot start, so the caller can show
// the flat portrait instead.
const AsciiPortrait3D = ({ onError }) => {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const [width, setWidth] = useState(() => window.innerWidth);

  useEffect(() => {
    const update = () => setWidth(window.innerWidth);
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const size = calculateSize(width);
  // The canvas is larger than the portrait, but never wider than the window.
  const bleed = Math.max(
    0,
    Math.floor(Math.min(size * VIEW.bleed, (width - size) / 2))
  );
  const view = size + bleed * 2;

  useEffect(() => {
    let stopped = false;
    let stop = () => {};

    Promise.all([loadPortrait(size), fontReady()])
      .then(([raw]) => {
        if (stopped) return;
        stop = startScene({
          canvas: canvasRef.current,
          wrap: wrapRef.current,
          raw,
          size,
          view,
        });
      })
      .catch((error) => {
        if (!stopped && onError) onError(error);
      });

    return () => {
      stopped = true;
      stop();
    };
  }, [size, view, onError]);

  return (
    <div
      ref={wrapRef}
      className="simulation-container"
      style={{
        position: "relative",
        width: `${size}px`,
        height: `${size}px`,
        cursor: "crosshair",
      }}
    >
      <canvas
        key={`${size}-${view}`}
        ref={canvasRef}
        aria-hidden="true"
        style={{
          position: "absolute",
          left: `${-bleed}px`,
          top: `${-bleed}px`,
          width: `${view}px`,
          height: `${view}px`,
          pointerEvents: "none",
        }}
      />
    </div>
  );
};

export default AsciiPortrait3D;
