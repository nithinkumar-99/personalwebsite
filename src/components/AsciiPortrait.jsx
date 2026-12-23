import React, { useRef, useEffect, useState } from "react";

// The portrait is drawn from /profile.png (a cut-out with a transparent
// background). Replace that file to change the portrait.

// Module-level cache to persist between remounts
const memoryCache = {};

// Framing and tone for the portrait.
//   zoom      how large the photo is drawn relative to the canvas
//   top       where the top of the photo sits, as a share of the canvas
//   detail    how strongly local contrast is raised
//   gamma     above 1 darkens the midtones, so only highlights reach "@"
//   edge      width of the fade at the sides and bottom
//   chin      where the face ends, as a share of the canvas height
//   bodyFade  how much the body dims by the bottom edge
const FRAME = {
  zoom: 1.12,
  top: -0.02,
  detail: 0.8,
  gamma: 1.2,
  edge: 0.16,
  chin: 0.69,
  bodyFade: 0.4,
};

// The mouth, as shares of the canvas. When the portrait talks, everything
// from the lip line to the chin drops and springs back.
//   lip    where the lips part
//   reach  half the width that moves
//   drop   how far the jaw falls at full volume
const MOUTH = { x: 0.505, lip: 0.572, reach: 0.14, drop: 0.045 };

// How much a character follows the jaw, from 0 (still) to 1.
const jawWeight = (x, y, size) => {
  const v = y / size;
  const side = Math.abs(x / size - MOUTH.x) / MOUTH.reach;
  if (v < MOUTH.lip || side >= 1) return 0;
  const below = Math.max(0, 1 - Math.max(0, v - FRAME.chin) / 0.08);
  return (1 - side * side) * below;
};

// Character size and spacing for a given canvas size.
const gridFor = (size) => {
  const fontSize = size <= 280 ? 4.5 : 6;
  return { fontSize, colGap: fontSize * 0.68, rowGap: fontSize };
};

const calculateSize = (width) => {
  if (width <= 480) {
    return Math.min(220, width - 40);
  } else if (width <= 768) {
    return Math.min(280, width - 60);
  } else {
    return 400;
  }
};

// ASCII character set from sparse to dense
const CHARS = " .:-=+*#%@".split("");

const createParticlesFromRaw = (rawParticles, targetSize) => {
  const { fontSize } = gridFor(targetSize);
  return rawParticles.map((p) => ({
    x: p.x + (Math.random() - 0.5) * 400,
    y: p.y + (Math.random() - 0.5) * 400,
    targetX: p.x,
    targetY: p.y,
    vx: 0,
    vy: 0,
    char: p.char,
    color: p.color,
    fontSize: fontSize,
    baseAlpha: p.alpha,
    currentAlpha: 0,
    delay: Math.random() * 0.4,
    shimmer: Math.random() * Math.PI * 2,
    jaw: jawWeight(p.x, p.y, targetSize),
  }));
};

// Turns the photo into a grid of characters. Each cell takes the average
// tone of the pixels under it, the tones are stretched to use the full
// range, and local contrast is raised so eyes, brows, and the smile read
// at this size. The shoulders fade out toward the edges of the canvas.
const processImage = (img, targetSize) => {
  const offscreen = document.createElement("canvas");
  const offCtx = offscreen.getContext("2d", { willReadFrequently: true });
  offscreen.width = targetSize;
  offscreen.height = targetSize;

  const drawSize = targetSize * FRAME.zoom;
  const scale = drawSize / Math.max(img.width, img.height);
  const drawWidth = img.width * scale;
  const drawHeight = img.height * scale;
  offCtx.imageSmoothingQuality = "high";
  offCtx.drawImage(
    img,
    (targetSize - drawWidth) / 2,
    targetSize * FRAME.top,
    drawWidth,
    drawHeight
  );
  const pixels = offCtx.getImageData(0, 0, targetSize, targetSize).data;

  const { colGap, rowGap } = gridFor(targetSize);
  const cols = Math.floor(targetSize / colGap);
  const rows = Math.floor(targetSize / rowGap);
  const tone = new Float32Array(cols * rows);
  const inside = new Uint8Array(cols * rows);

  // Average tone per cell, counting only pixels that belong to the subject.
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x0 = Math.floor(col * colGap);
      const x1 = Math.min(targetSize, Math.ceil((col + 1) * colGap));
      const y0 = Math.floor(row * rowGap);
      const y1 = Math.min(targetSize, Math.ceil((row + 1) * rowGap));
      let sum = 0;
      let hits = 0;
      let total = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * targetSize + x) * 4;
          total++;
          if (pixels[i + 3] > 128) {
            sum +=
              0.2126 * pixels[i] +
              0.7152 * pixels[i + 1] +
              0.0722 * pixels[i + 2];
            hits++;
          }
        }
      }
      const cell = row * cols + col;
      if (total && hits / total > 0.45) {
        inside[cell] = 1;
        tone[cell] = sum / hits / 255;
      }
    }
  }

  // Stretch the tones between the 2nd and 98th percentile.
  const sorted = Array.from(tone.filter((_, i) => inside[i])).sort(
    (a, b) => a - b
  );
  if (!sorted.length) return [];
  const low = sorted[Math.floor(sorted.length * 0.02)];
  const high = sorted[Math.floor(sorted.length * 0.98)];
  const range = Math.max(0.001, high - low);
  for (let i = 0; i < tone.length; i++) {
    tone[i] = Math.max(0, Math.min(1, (tone[i] - low) / range));
  }

  // Local contrast: push each cell away from the average of its neighbours.
  const radius = 3;
  const sharp = new Float32Array(tone.length);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const cell = row * cols + col;
      if (!inside[cell]) continue;
      let sum = 0;
      let count = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const r = row + dy;
          const c = col + dx;
          if (r < 0 || c < 0 || r >= rows || c >= cols) continue;
          const near = r * cols + c;
          if (!inside[near]) continue;
          sum += tone[near];
          count++;
        }
      }
      const lifted = tone[cell] + FRAME.detail * (tone[cell] - sum / count);
      sharp[cell] = Math.pow(Math.max(0, Math.min(1, lifted)), FRAME.gamma);
    }
  }

  const smooth = (edge0, edge1, value) => {
    const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  };

  const rawParticles = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const cell = row * cols + col;
      if (!inside[cell]) continue;
      const u = (col + 0.5) / cols;
      const v = (row + 0.5) / rows;

      // Below the chin the tones are pulled into a narrow middle band, so
      // the clothes stay visible without competing with the face.
      const below = smooth(FRAME.chin - 0.04, FRAME.chin + 0.08, v);
      const value =
        sharp[cell] * (1 - below) + (0.3 + 0.3 * sharp[cell]) * below;

      // Fade toward the sides and the bottom.
      const side = smooth(0, FRAME.edge, Math.min(u, 1 - u));
      const bottom = smooth(0, FRAME.edge, 1 - v);
      const body = 1 - FRAME.bodyFade * smooth(FRAME.chin, 1, v);
      const fade = side * bottom * body;
      if (fade < 0.04) continue;

      const charIndex = 1 + Math.round(value * (CHARS.length - 2));
      const lift = Math.pow(value, 2);
      rawParticles.push({
        x: Number(((col + 0.5) * colGap).toFixed(1)),
        y: Number(((row + 0.5) * rowGap).toFixed(1)),
        char: CHARS[charIndex],
        alpha: Number(((0.24 + 0.76 * value) * fade).toFixed(3)),
        color: `rgb(${Math.round(98 + lift * 110)}, ${Math.round(
          208 + lift * 30
        )}, 255)`,
      });
    }
  }
  return rawParticles;
};

// `fixedSize` keeps the portrait at one size instead of following the window.
// `getLevel` returns how loud the voice is right now, from 0 to 1.
const AsciiPortrait = ({ fixedSize, getLevel }) => {
  const canvasRef = useRef(null);
  const mouseRef = useRef({ x: -1000, y: -1000, active: false });
  const mouseTargetRef = useRef({ x: -1000, y: -1000 });
  const particlesRef = useRef([]);
  const startTimeRef = useRef(null);
  const [windowSize, setSize] = useState(() => calculateSize(window.innerWidth));
  const size = fixedSize || windowSize;
  const [dataReady, setDataReady] = useState(false);

  useEffect(() => {
    const updateSize = () => {
      setSize(calculateSize(window.innerWidth));
    };

    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const hydrate = (raw) => {
      if (cancelled) return;
      particlesRef.current = createParticlesFromRaw(raw, size);
      setDataReady(true);
      startTimeRef.current = performance.now();
    };

    // 1. Check memory cache (defer so setState is not sync in the effect body)
    if (memoryCache[size]) {
      const cached = memoryCache[size];
      queueMicrotask(() => hydrate(cached));
      return () => {
        cancelled = true;
      };
    }

    // 2. Process the image
    const img = new Image();
    img.crossOrigin = "Anonymous";
    img.src = "/profile.png";
    img.onload = () => {
      const raw = processImage(img, size);
      memoryCache[size] = raw;
      hydrate(raw);
    };
    return () => {
      cancelled = true;
    };
  }, [size]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    let animationId;
    let level = 0;

    const draw = () => {
      animationId = requestAnimationFrame(draw);

      ctx.clearRect(0, 0, size, size);

      if (!dataReady || !particlesRef.current.length) return;

      const particles = particlesRef.current;
      const mouse = mouseRef.current;
      const mouseTarget = mouseTargetRef.current;
      const elapsed = (performance.now() - startTimeRef.current) / 1000;

      mouse.x += (mouseTarget.x - mouse.x) * 0.15;
      mouse.y += (mouseTarget.y - mouse.y) * 0.15;

      // Open quickly, close a little slower, the way a mouth does.
      const loudness = getLevel ? getLevel() : 0;
      level += (loudness - level) * (loudness > level ? 0.45 : 0.25);
      const drop = level * MOUTH.drop * size;

      const { fontSize } = gridFor(size);
      ctx.font = `500 ${fontSize}px "Geist Mono", ui-monospace, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      particles.forEach((p) => {
        const particleTime = elapsed - p.delay;
        if (particleTime < 0) return;

        const fadeProgress = Math.min(particleTime / 1.5, 1);
        const easedFade = 1 - Math.pow(1 - fadeProgress, 2);
        
        const isActive = mouse.active || particleTime < 3.0;
        const shimmerVal = isActive ? Math.sin(elapsed * 2 + p.shimmer) * 0.1 : 0;
        p.currentAlpha = Math.max(0, p.baseAlpha * easedFade + shimmerVal);

        const moveProgress = Math.min(particleTime / 2.5, 1);
        const easedMove = 1 - Math.pow(1 - moveProgress, 3);

        if (mouse.active) {
          const dx = p.x - mouse.x;
          const dy = p.y - mouse.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const maxDist = size * 0.2; // Proportional to size

          if (dist < maxDist && dist > 0) {
            const force = (1 - dist / maxDist) * 4;
            p.vx += (dx / dist) * force;
            p.vy += (dy / dist) * force;
          }
        }

        const dx = p.targetX - p.x;
        const dy = p.targetY - p.y;

        const pullStrength = 0.01 + easedMove * 0.08;
        p.vx += dx * pullStrength;
        p.vy += dy * pullStrength;

        // Damping only. A per-frame breath velocity held every character
        // off its target, so the portrait rested on a warped face until
        // that force turned off a few seconds later.
        p.vx *= mouse.active || particleTime < 3.0 ? 0.92 : 0.85;
        p.vy *= mouse.active || particleTime < 3.0 ? 0.92 : 0.85;

        if (
          !mouse.active &&
          moveProgress === 1 &&
          Math.abs(dx) < 0.5 &&
          Math.abs(dy) < 0.5
        ) {
          p.x = p.targetX;
          p.y = p.targetY;
          p.vx = 0;
          p.vy = 0;
        }

        p.x += p.vx;
        p.y += p.vy;

        // Brighter parts of the photo lean from the accent toward white.
        ctx.globalAlpha = Math.min(1, p.currentAlpha);
        ctx.fillStyle = p.color;
        ctx.fillText(p.char, p.x, p.y + drop * p.jaw);
      });
      ctx.globalAlpha = 1;
    };

    const handleMouseMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      mouseTargetRef.current.x = e.clientX - rect.left;
      mouseTargetRef.current.y = e.clientY - rect.top;
      mouseRef.current.active = true;
    };

    const handleTouchMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const touch = e.touches[0];
      mouseTargetRef.current.x = touch.clientX - rect.left;
      mouseTargetRef.current.y = touch.clientY - rect.top;
      mouseRef.current.active = true;
      if (e.cancelable) e.preventDefault();
    };

    const handleLeave = () => {
      mouseRef.current.active = false;
      mouseTargetRef.current.x = -1000;
      mouseTargetRef.current.y = -1000;
    };

    canvas.addEventListener("mousemove", handleMouseMove);
    canvas.addEventListener("mouseleave", handleLeave);
    canvas.addEventListener("touchmove", handleTouchMove, { passive: false });
    canvas.addEventListener("touchend", handleLeave);

    draw();

    return () => {
      cancelAnimationFrame(animationId);
      canvas.removeEventListener("mousemove", handleMouseMove);
      canvas.removeEventListener("mouseleave", handleLeave);
      canvas.removeEventListener("touchmove", handleTouchMove);
      canvas.removeEventListener("touchend", handleLeave);
    };
  }, [size, dataReady, getLevel]);

  return (
    <canvas
      ref={canvasRef}
      className="simulation-container"
      style={{
        width: `${size}px`,
        height: `${size}px`,
        cursor: "crosshair",
        touchAction: "none",
      }}
    />
  );
};

export default AsciiPortrait;
