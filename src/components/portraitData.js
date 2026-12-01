// Turns /profile.png (a cut-out with a transparent background) into the grid
// of characters that both portraits draw. Replace that file to change the
// portrait.

// Framing and tone for the portrait.
//   zoom      how large the photo is drawn relative to the canvas
//   top       where the top of the photo sits, as a share of the canvas
//   detail    how strongly local contrast is raised
//   gamma     above 1 darkens the midtones, so only highlights reach "@"
//   edge      width of the fade at the sides and bottom
//   chin      where the face ends, as a share of the canvas height
//   bodyFade  how much the body dims by the bottom edge
export const FRAME = {
  zoom: 1.12,
  top: -0.02,
  detail: 0.8,
  gamma: 1.2,
  edge: 0.16,
  chin: 0.69,
  bodyFade: 0.4,
};

// Shape of the relief used by the 3D portrait.
//   dome    how far from the outline the surface keeps rising, as a share
//           of the canvas
//   body    height of the shoulders relative to the face
//   relief  how much the light and dark areas of the photo add to the shape
const DEPTH = {
  dome: 0.2,
  body: 0.5,
  relief: 0.3,
};

// ASCII character set from sparse to dense
export const CHARS = " .:-=+*#%@".split("");

// Character size and spacing for a given canvas size.
export const gridFor = (size) => {
  const fontSize = size <= 280 ? 4.5 : 6;
  return { fontSize, colGap: fontSize * 0.68, rowGap: fontSize };
};

export const calculateSize = (width) => {
  if (width <= 480) {
    return Math.min(220, width - 40);
  } else if (width <= 768) {
    return Math.min(280, width - 60);
  } else {
    return 400;
  }
};

const clamp01 = (value) => Math.max(0, Math.min(1, value));

const smooth = (edge0, edge1, value) => {
  const t = clamp01((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

// Average of the cells within `radius` that belong to the subject.
const blur = (values, inside, cols, rows, radius) => {
  const out = new Float32Array(values.length);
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
          sum += values[near];
          count++;
        }
      }
      out[cell] = sum / count;
    }
  }
  return out;
};

// Distance from each cell to the outline of the subject, in pixels. The
// edges of the canvas do not count as outline, so the shoulders do not
// curve away where the picture is simply cropped.
const distanceToOutline = (inside, cols, rows, colGap, rowGap) => {
  const far = 1e6;
  const diagonal = Math.hypot(colGap, rowGap);
  const dist = new Float32Array(inside.length);
  for (let i = 0; i < dist.length; i++) dist[i] = inside[i] ? far : 0;
  const at = (row, col) =>
    row < 0 || col < 0 || row >= rows || col >= cols
      ? far
      : dist[row * cols + col];

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const cell = row * cols + col;
      if (!inside[cell]) continue;
      dist[cell] = Math.min(
        dist[cell],
        at(row, col - 1) + colGap,
        at(row - 1, col) + rowGap,
        at(row - 1, col - 1) + diagonal,
        at(row - 1, col + 1) + diagonal
      );
    }
  }
  for (let row = rows - 1; row >= 0; row--) {
    for (let col = cols - 1; col >= 0; col--) {
      const cell = row * cols + col;
      if (!inside[cell]) continue;
      dist[cell] = Math.min(
        dist[cell],
        at(row, col + 1) + colGap,
        at(row + 1, col) + rowGap,
        at(row + 1, col + 1) + diagonal,
        at(row + 1, col - 1) + diagonal
      );
    }
  }
  return dist;
};

// Each cell takes the average tone of the pixels under it, the tones are
// stretched to use the full range, and local contrast is raised so eyes,
// brows, and the smile read at this size. The shoulders fade out toward the
// edges of the canvas. Each character also gets a depth between 0 (back)
// and 1 (front) for the 3D portrait.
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
    tone[i] = clamp01((tone[i] - low) / range);
  }

  // Local contrast: push each cell away from the average of its neighbours.
  const around = blur(tone, inside, cols, rows, 3);
  const sharp = new Float32Array(tone.length);
  for (let cell = 0; cell < tone.length; cell++) {
    if (!inside[cell]) continue;
    const lifted = tone[cell] + FRAME.detail * (tone[cell] - around[cell]);
    sharp[cell] = Math.pow(clamp01(lifted), FRAME.gamma);
  }

  // Depth: a rounded surface that rises from the outline, with the lit
  // parts of the face (nose, cheeks, forehead) a little further forward.
  const outline = distanceToOutline(inside, cols, rows, colGap, rowGap);
  const soft = blur(tone, inside, cols, rows, 2);
  const rough = new Float32Array(tone.length);
  for (let row = 0; row < rows; row++) {
    const v = (row + 0.5) / rows;
    const below = smooth(FRAME.chin - 0.04, FRAME.chin + 0.08, v);
    for (let col = 0; col < cols; col++) {
      const cell = row * cols + col;
      if (!inside[cell]) continue;
      const t = Math.min(1, outline[cell] / (targetSize * DEPTH.dome));
      const dome = Math.sqrt(1 - (1 - t) * (1 - t));
      const face = dome * (1 - DEPTH.relief) + soft[cell] * DEPTH.relief * dome;
      const body = dome * DEPTH.body;
      rough[cell] = face * (1 - below) + body * below;
    }
  }
  const depth = blur(rough, inside, cols, rows, 1);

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

      // Brighter parts of the photo lean from ice blue toward white.
      const charIndex = 1 + Math.round(value * (CHARS.length - 2));
      const lift = Math.pow(value, 2);
      const rgb = [
        Math.round(98 + lift * 110),
        Math.round(208 + lift * 30),
        255,
      ];
      rawParticles.push({
        x: Number(((col + 0.5) * colGap).toFixed(1)),
        y: Number(((row + 0.5) * rowGap).toFixed(1)),
        charIndex,
        char: CHARS[charIndex],
        alpha: Number(((0.24 + 0.76 * value) * fade).toFixed(3)),
        rgb,
        color: `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`,
        depth: Number(depth[cell].toFixed(3)),
      });
    }
  }
  return rawParticles;
};

// One request and one pass over the image per canvas size, shared between
// remounts.
const cache = {};

export const loadPortrait = (size) => {
  if (!cache[size]) {
    cache[size] = new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "Anonymous";
      img.onload = () => resolve(processImage(img, size));
      img.onerror = () => {
        delete cache[size];
        reject(new Error("The portrait image did not load."));
      };
      img.src = "/profile.png";
    });
  }
  return cache[size];
};
