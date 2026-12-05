import { BACKGROUND, freshSeed, seeded } from "./random";

// A flowering branch. One rule builds it: a branch runs a short way, then
// splits into a leader that carries on and a side shoot or two, each
// thinner and shorter than the branch it came from. The angles and lengths
// come from a seeded generator, so every seed gives a different branch.

const BARK = [
  [120, 112, 52],
  [150, 146, 70],
];
// Each branch flowers in one of these sets, dark to light.
const PETAL_SETS = [
  [
    [236, 196, 120],
    [246, 226, 178],
    [250, 240, 214],
    [255, 250, 238],
    [255, 255, 255],
  ],
  [
    [226, 72, 40],
    [240, 116, 70],
    [248, 164, 112],
    [252, 212, 176],
    [255, 242, 228],
  ],
  [
    [238, 170, 44],
    [250, 200, 84],
    [255, 222, 132],
    [255, 238, 188],
    [255, 250, 232],
  ],
];
const HOLD_SECONDS = 6;
const FADE_SECONDS = 1.2;
// Seconds for the wood to grow one canvas height.
const PACE = 11;

// Lays out a whole branch in a unit square. Every stick and petal records
// the time it starts, so the drawing can follow the growth.
function plan(seed) {
  const random = seeded(seed);
  const between = (low, high) => low + random() * (high - low);
  const sticks = [];
  const petals = [];
  const shades = PETAL_SETS[Math.floor(random() * PETAL_SETS.length)];

  const flower = (x, y, at, size) => {
    const count = 2 + Math.floor(random() * 3);
    const tint = random();
    for (let n = 0; n < count; n++) {
      const turn = random() * Math.PI * 2;
      const away = between(0.2, 1) * size;
      const shade = Math.min(
        shades.length - 1,
        Math.floor((tint * 0.6 + random() * 0.6) * shades.length)
      );
      petals.push({
        x: x + Math.cos(turn) * away,
        y: y + Math.sin(turn) * away,
        size: between(0.7, 1.15) * size,
        color: shades[shade],
        at: at + between(0.25, 1.6),
      });
    }
  };

  const branch = (x, y, heading, length, width, depth, at) => {
    const pieces = 3;
    const step = length / pieces;
    const lean = between(-0.09, 0.09);
    for (let n = 0; n < pieces; n++) {
      heading += lean + between(-0.1, 0.1);
      const toX = x + Math.cos(heading) * step;
      const toY = y + Math.sin(heading) * step;
      const thinner = width * (1 - 0.3 / pieces);
      const until = at + step * PACE;
      sticks.push({ x, y, toX, toY, width, thinner, depth, at, until, done: 0 });
      if (depth >= 3 && random() < 0.1 + depth * 0.09) {
        flower(toX, toY, until, between(0.008, 0.012));
      }
      x = toX;
      y = toY;
      width = thinner;
      at = until;
    }

    if (depth >= 6 || length < 0.035) {
      flower(x, y, at, between(0.009, 0.014));
      return;
    }

    // The leader keeps most of the heading. Shoots leave to either side.
    const side = random() < 0.5 ? -1 : 1;
    branch(
      x,
      y,
      heading + side * between(0.05, 0.28),
      length * between(0.74, 0.88),
      width * 0.78,
      depth + 1,
      at
    );
    const shoots = random() < (depth < 2 ? 0.75 : 0.3) ? 2 : 1;
    for (let n = 0; n < shoots; n++) {
      const way = n === 0 ? -side : side;
      branch(
        x,
        y,
        heading + way * between(0.42, 0.85),
        length * between(0.5, 0.72),
        width * 0.6,
        depth + 1,
        at + between(0, 0.25)
      );
    }
  };

  // The trunk starts at the bottom edge and heads up, a little off true.
  branch(0.5, 0.985, -Math.PI / 2 + between(-0.12, 0.12), 0.21, 0.016, 0, 0);

  // Scale the plan to sit inside the square with a margin.
  let left = 1;
  let right = 0;
  let top = 1;
  for (const s of sticks) {
    left = Math.min(left, s.x, s.toX);
    right = Math.max(right, s.x, s.toX);
    top = Math.min(top, s.y, s.toY);
  }
  const fit = Math.min(0.9 / (0.985 - top), 0.86 / (right - left));
  const middle = (left + right) / 2;
  const placeX = (x) => 0.5 + (x - middle) * fit;
  const placeY = (y) => 0.985 - (0.985 - y) * fit;
  for (const s of sticks) {
    s.x = placeX(s.x);
    s.toX = placeX(s.toX);
    s.y = placeY(s.y);
    s.toY = placeY(s.toY);
    s.width *= fit;
    s.thinner *= fit;
  }
  for (const f of petals) {
    f.x = placeX(f.x);
    f.y = placeY(f.y);
    f.size *= fit;
  }

  petals.sort((a, b) => a.at - b.at);
  const end = Math.max(
    sticks.reduce((latest, s) => Math.max(latest, s.until), 0),
    petals.length ? petals[petals.length - 1].at : 0
  );
  return { sticks, petals, end };
}

export default function blossom(p, side, still) {
  let tree = null;
  let clock = 0;
  let opened = 0;

  const plant = () => {
    tree = plan(freshSeed());
    // A still tree starts fully grown.
    clock = still ? tree.end : 0;
    opened = 0;
    p.background(...BACKGROUND);
  };

  // Draws whatever grew between the last call and `clock`.
  const paint = () => {
    const unit = p.width;
    for (const s of tree.sticks) {
      if (s.done >= 1 || clock <= s.at) continue;
      const now = Math.min(1, (clock - s.at) / (s.until - s.at));
      const from = s.done;
      const tone = BARK[s.depth > 2 ? 1 : 0];
      p.stroke(...tone);
      p.strokeWeight(
        Math.max(1, (s.width + (s.thinner - s.width) * now) * unit)
      );
      p.line(
        (s.x + (s.toX - s.x) * from) * unit,
        (s.y + (s.toY - s.y) * from) * unit,
        (s.x + (s.toX - s.x) * now) * unit,
        (s.y + (s.toY - s.y) * now) * unit
      );
      s.done = now;
    }
    p.noStroke();
    while (opened < tree.petals.length && tree.petals[opened].at <= clock) {
      const f = tree.petals[opened++];
      p.fill(...f.color, 190);
      p.circle(f.x * unit, f.y * unit, f.size * 2 * unit);
    }
  };

  p.setup = () => {
    const canvas = p.createCanvas(side(), side());
    p.pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
    p.strokeCap(p.ROUND);
    canvas.mouseClicked(plant);
    plant();
  };

  p.resized = () => {
    p.background(...BACKGROUND);
    for (const s of tree.sticks) s.done = 0;
    opened = 0;
    paint();
  };

  p.draw = () => {
    clock += Math.min(p.deltaTime, 50) / 1000;
    if (still || clock <= tree.end) {
      paint();
      return;
    }
    const rest = clock - tree.end;
    if (rest > HOLD_SECONDS + FADE_SECONDS) plant();
    else if (rest > HOLD_SECONDS) p.background(...BACKGROUND, 28);
    else paint();
  };
}
