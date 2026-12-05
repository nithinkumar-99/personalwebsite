import { createCrystal } from "./crystal";
import { BACKGROUND, freshSeed, gradient, seeded } from "./random";

const RADIUS = 110;
const FULL = RADIUS * 0.9;
const GROW_SECONDS = 14;
const HOLD_SECONDS = 5;
const FADE_SECONDS = 1.2;
// Milliseconds of simulation allowed per frame.
const BUDGET = 7;

// Each runs from the middle of the flake to the tips.
const PALETTES = [
  [
    [48, 104, 224],
    [104, 208, 246],
    [240, 250, 255],
  ],
  [
    [100, 255, 218],
    [112, 176, 255],
    [232, 240, 255],
  ],
  [
    [255, 209, 102],
    [150, 236, 214],
    [236, 246, 255],
  ],
];

// The conditions one flake grows in. The vapor level and diffusion rate
// are fixed for a flake. The freezing rate changes a few times on the way
// out, which is what gives each flake its own sequence of plates and arms.
function weather(seed) {
  const random = seeded(seed);
  const beta = 0.34 + random() * 0.3;
  const alpha = 0.8 + random() * 1.4;
  const phases = [];
  const count = 2 + Math.floor(random() * 3);
  let from = 0;
  for (let n = 0; n < count; n++) {
    phases.push({ from, gamma: 0.0002 * Math.pow(30, random()) });
    from += (0.9 - from) * (0.25 + random() * 0.4);
  }
  return { beta, alpha, phases };
}

export default function snowflake(p, side, still) {
  const crystal = createCrystal(RADIUS);
  let flake = null;
  let palette = PALETTES[0];
  let made = 0;
  let drawn = 0;
  let target = 0;
  let rest = 0;

  const plant = () => {
    flake = weather(freshSeed());
    palette = PALETTES[made % PALETTES.length];
    made++;
    crystal.reset(flake.beta);
    drawn = 0;
    target = 0;
    rest = 0;
    p.background(...BACKGROUND);
  };

  // Draws the cells that froze since the last call. The grid is turned a
  // quarter so that one arm points straight up.
  const paint = () => {
    const scale = p.width / 2 / (RADIUS * 1.02);
    const half = p.width / 2;
    const size = scale * 1.08;
    for (; drawn < crystal.count; drawn++) {
      const cell = crystal.order[drawn];
      const q = (cell % crystal.width) - RADIUS;
      const r = Math.floor(cell / crystal.width) - RADIUS;
      // Most cells freeze late, filling in behind the tips. Squaring the
      // position gives the early colors a fair share of the flake.
      const when = crystal.reachWhen[drawn] / FULL;
      p.fill(...gradient(palette, when * when));
      p.circle(half + r * 0.8660254 * scale, half + (q + r / 2) * scale, size);
    }
  };

  p.setup = () => {
    const canvas = p.createCanvas(side(), side());
    p.pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
    p.noStroke();
    canvas.mouseClicked(plant);
    plant();
  };

  // A still flake is not shown until it is whole.
  const show = () => {
    if (!still || crystal.reach >= FULL) paint();
  };

  p.resized = () => {
    p.background(...BACKGROUND);
    drawn = 0;
    show();
  };

  p.draw = () => {
    const delta = Math.min(p.deltaTime, 50) / 1000;

    if (crystal.reach < FULL) {
      target = still
        ? FULL
        : Math.min(FULL, target + (FULL / GROW_SECONDS) * delta);
      const started = performance.now();
      while (crystal.reach < target && performance.now() - started < BUDGET) {
        const at = crystal.reach / RADIUS;
        let gamma = flake.phases[0].gamma;
        for (const phase of flake.phases) {
          if (at >= phase.from) gamma = phase.gamma;
        }
        crystal.step(flake.alpha, gamma);
      }
      show();
      return;
    }
    if (still) return;

    rest += delta;
    if (rest > HOLD_SECONDS + FADE_SECONDS) plant();
    else if (rest > HOLD_SECONDS) p.background(...BACKGROUND, 28);
  };
}
