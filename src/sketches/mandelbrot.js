// A slow dive into the boundary of the Mandelbrot set, drawn by a fragment
// shader. For each pixel the shader counts how many times z = z*z + c can
// repeat before z leaves a circle of radius 8, and colors by that count.

const VERTEX = `
precision highp float;
attribute vec3 aPosition;
attribute vec2 aTexCoord;
uniform mat4 uModelViewMatrix;
uniform mat4 uProjectionMatrix;
varying vec2 vPlace;
void main() {
  vPlace = aTexCoord;
  gl_Position = uProjectionMatrix * uModelViewMatrix * vec4(aPosition, 1.0);
}
`;

const FRAGMENT = `
precision highp float;
varying vec2 vPlace;
uniform vec2 uCenter;
uniform float uSpan;
uniform float uShift;

const int LIMIT = 360;
const vec3 GROUND = vec3(0.008, 0.047, 0.106);

// Mostly blues, so the large flat areas stay calm. Gold is only the peak.
vec3 ramp(float t) {
  vec3 deep = vec3(0.055, 0.165, 0.431);
  vec3 blue = vec3(0.153, 0.431, 0.863);
  vec3 mint = vec3(0.275, 0.820, 0.761);
  vec3 gold = vec3(0.980, 0.780, 0.361);
  if (t < 0.45) return mix(deep, blue, t / 0.45);
  if (t < 0.8) return mix(blue, mint, (t - 0.45) / 0.35);
  return mix(mint, gold, (t - 0.8) / 0.2);
}

// Where a band sits in the palette. It rises and falls, so neighboring
// bands are always close in color, and uShift cycles the whole set.
float tone(float band) {
  return abs(fract(band * 0.11 + uShift) * 2.0 - 1.0);
}

void main() {
  vec2 c = uCenter + (vPlace - 0.5) * vec2(uSpan, -uSpan);

  // Points in the main heart shape and the disc beside it never escape,
  // so there is no need to count for them.
  float x = c.x - 0.25;
  float q = x * x + c.y * c.y;
  bool settled = q * (q + x) < 0.25 * c.y * c.y
    || (c.x + 1.0) * (c.x + 1.0) + c.y * c.y < 0.0625;

  vec2 z = vec2(0.0);
  float count = 0.0;
  bool escaped = false;
  if (!settled) {
    for (int i = 0; i < LIMIT; i++) {
      z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
      if (dot(z, z) > 64.0) {
        escaped = true;
        break;
      }
      count += 1.0;
    }
  }
  if (!escaped) {
    gl_FragColor = vec4(GROUND, 1.0);
    return;
  }

  // A fractional count, so a band edge can sit between two whole counts.
  float smoothCount = count + 1.0 - log2(0.5 * log2(dot(z, z)));

  // Flat bands of color, like contour lines. The square root keeps the
  // bands a readable width both far out and deep in, where counts are high.
  float level = sqrt(smoothCount) * 2.2;
  float band = floor(level);
  float edge = smoothstep(0.0, 0.03, fract(level));
  vec3 color = mix(ramp(tone(band - 1.0)), ramp(tone(band)), edge);
  float glow = smoothstep(1.0, 9.0, smoothCount);
  gl_FragColor = vec4(mix(GROUND, color, glow), 1.0);
}
`;

// Places on the boundary worth diving into.
const PLACES = [
  [-0.743643887, 0.131825904],
  [-0.10109636, 0.95628651],
  [-1.25066, 0.02012],
  [0.2549870375, -0.0005679790],
  [-0.7453, 0.1127],
  [-0.16070135, 1.0375665],
];

// How long the point (x, y) lasts before it flies off, as a fractional count
// that rises smoothly toward the set. Infinity for a point that never does.
function lasts(x, y) {
  let a = 0;
  let b = 0;
  for (let n = 0; n < 300; n++) {
    const next = a * a - b * b + x;
    b = 2 * a * b + y;
    a = next;
    const size = a * a + b * b;
    if (size > 64) return n + 1 - Math.log2(0.5 * Math.log2(size));
  }
  return Infinity;
}

const TURNS = Array.from({ length: 16 }, (_, n) => {
  const turn = (n / 16) * Math.PI * 2;
  return [Math.cos(turn), Math.sin(turn)];
});

// The detail is all at the boundary. A click on plain ground is walked uphill
// to the boundary nearest it, so every dive finds something to look at.
function nearestDetail(x, y, span) {
  // Past `most` the view at full depth is mostly points the shader gives up
  // on, which it paints as plain ground.
  const enough = 90;
  const most = 160;
  let at = [x, y];
  let count = lasts(x, y);

  // Inside the set there is no slope to follow. Step out to the nearest point
  // that escapes and start from there.
  for (let ring = 1; count === Infinity && ring <= 40; ring++) {
    for (const [dx, dy] of TURNS) {
      const reach = ring * 0.025 * span;
      const found = lasts(x + dx * reach, y + dy * reach);
      if (found !== Infinity) {
        at = [x + dx * reach, y + dy * reach];
        count = found;
        break;
      }
    }
  }
  if (count === Infinity) return [x, y];

  let reach = span * 0.1;
  for (let step = 0; step < 200 && count < enough && reach > 1e-7; step++) {
    let best = null;
    let bestCount = count;
    for (const [dx, dy] of TURNS) {
      const found = lasts(at[0] + dx * reach, at[1] + dy * reach);
      if (found <= most && found > bestCount) {
        best = [at[0] + dx * reach, at[1] + dy * reach];
        bestCount = found;
      }
    }
    if (best) {
      at = best;
      count = bestCount;
    } else {
      reach *= 0.6;
    }
  }
  return at;
}

const WIDE = 3.1;
// Below this the pixels are smaller than the shader's numbers can tell apart.
const DEEP = 0.0006;
const SECONDS_PER_HALVING = 1.9;
const WHOLE_SET = [-0.6, 0];

// With `still` set there is no dive. The whole set is shown, and each click
// jumps four times closer to the place clicked.
export default function mandelbrot(p, side, still) {
  let field;
  let place = 0;
  let center = WHOLE_SET;
  let aim = PLACES[0];
  let span = WIDE;
  let inward = true;
  let clock = 0;
  let stale = true;

  // A pixel near the set costs hundreds of repeats, which a weak graphics
  // card cannot always do in time. When frames stay slow, draw fewer pixels.
  let density = Math.min(window.devicePixelRatio || 1, 2);
  let slow = 0;
  const easeOff = () => {
    // Under 25 frames a second. Longer gaps are pauses, not slow frames.
    if (p.deltaTime > 40 && p.deltaTime < 250) slow++;
    else if (slow > 0) slow--;
    if (slow < 45 || density <= 0.5) return;
    density = Math.max(0.5, density * 0.75);
    p.pixelDensity(density);
    slow = 0;
  };

  p.setup = () => {
    const canvas = p.createCanvas(side(), side(), p.WEBGL);
    p.pixelDensity(density);
    p.noStroke();
    field = p.createShader(VERTEX, FRAGMENT);

    // A click picks the point to dive toward.
    canvas.mouseClicked((event) => {
      aim = nearestDetail(
        center[0] + (event.offsetX / canvas.elt.clientWidth - 0.5) * span,
        center[1] - (event.offsetY / canvas.elt.clientHeight - 0.5) * span,
        span
      );
      inward = true;
      if (!still) return;
      span /= 4;
      center = aim;
      if (span < DEEP) {
        span = WIDE;
        center = WHOLE_SET;
      }
      stale = true;
    });
  };

  p.resized = () => {
    stale = true;
  };

  const show = () => {
    p.shader(field);
    field.setUniform("uCenter", center);
    field.setUniform("uSpan", span);
    field.setUniform("uShift", clock * 0.02);
    p.plane(p.width, p.height);
  };

  p.draw = () => {
    if (still) {
      if (stale) show();
      stale = false;
      return;
    }
    easeOff();
    const delta = Math.min(p.deltaTime, 50) / 1000;
    clock += delta;

    const factor = Math.pow(2, delta / SECONDS_PER_HALVING);
    if (inward) {
      span /= factor;
      if (span <= DEEP) inward = false;
    } else {
      span *= factor;
      if (span >= WIDE) {
        inward = true;
        place = (place + 1) % PLACES.length;
        aim = PLACES[place];
      }
    }

    // The view slides toward the aim faster than it zooms, so the aim is
    // centered well before it matters.
    const pull = 1 - Math.exp(-delta * 2.5);
    center = [
      center[0] + (aim[0] - center[0]) * pull,
      center[1] + (aim[1] - center[1]) * pull,
    ];

    show();
  };
}
