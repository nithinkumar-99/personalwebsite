// Snow crystal growth after Reiter's cellular model (C. Reiter, 2005).
//
// Every cell of a hexagonal grid holds an amount of water. A cell is ice
// once it holds 1 or more. Ice cells and their neighbours are "receptive":
// they keep the water they have and gain `gamma` each step. Water in every
// other cell diffuses to its six neighbours at rate `alpha`. The rim of the
// grid is held at the background vapour level `beta`.
//
// Cells are stored in axial coordinates (q, r) in one flat array, so the
// six neighbours of a cell are fixed index offsets.
export function createCrystal(radius) {
  const width = 2 * radius + 1;
  const count = width * width;
  let water = new Float32Array(count);
  let next = new Float32Array(count);
  const vapour = new Float32Array(count);
  const ice = new Uint8Array(count);
  const receptive = new Uint8Array(count);
  const distance = new Uint16Array(count);

  const inside = [];
  const rim = [];
  for (let r = -radius; r <= radius; r++) {
    for (let q = -radius; q <= radius; q++) {
      const d = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
      const i = q + radius + (r + radius) * width;
      distance[i] = d;
      if (d < radius) inside.push(i);
      else if (d === radius) rim.push(i);
    }
  }
  const cells = Int32Array.from(inside);
  const frozen = new Int32Array(cells.length);
  const centre = radius + radius * width;
  const offsets = [1, -1, width, -width, 1 - width, width - 1];

  const crystal = {
    radius,
    width,
    // Every ice cell in the order it froze, and how far the crystal
    // reached at that moment. `count` is how many entries are filled.
    order: new Int32Array(cells.length),
    reachWhen: new Uint16Array(cells.length),
    count: 0,
    reach: 0,
    steps: 0,

    reset(beta) {
      water.fill(0);
      next.fill(0);
      vapour.fill(0);
      ice.fill(0);
      receptive.fill(0);
      for (let j = 0; j < cells.length; j++) water[cells[j]] = beta;
      for (let j = 0; j < rim.length; j++) {
        water[rim[j]] = beta;
        next[rim[j]] = beta;
        vapour[rim[j]] = beta;
      }
      water[centre] = 1;
      ice[centre] = 1;
      receptive[centre] = 1;
      for (const o of offsets) receptive[centre + o] = 1;
      crystal.order[0] = centre;
      crystal.reachWhen[0] = 0;
      crystal.count = 1;
      crystal.reach = 0;
      crystal.steps = 0;
    },

    step(alpha, gamma) {
      const k = alpha / 12;
      const w = width;
      const total = cells.length;
      for (let j = 0; j < total; j++) {
        const i = cells[j];
        vapour[i] = receptive[i] ? 0 : water[i];
      }
      let made = 0;
      for (let j = 0; j < total; j++) {
        const i = cells[j];
        const around =
          vapour[i + 1] +
          vapour[i - 1] +
          vapour[i + w] +
          vapour[i - w] +
          vapour[i + 1 - w] +
          vapour[i + w - 1];
        const own = vapour[i];
        let value = own + k * (around - 6 * own);
        if (receptive[i]) {
          value += water[i] + gamma;
          if (!ice[i] && value >= 1) frozen[made++] = i;
        }
        next[i] = value;
      }
      const swap = water;
      water = next;
      next = swap;
      for (let j = 0; j < made; j++) {
        const i = frozen[j];
        ice[i] = 1;
        receptive[i] = 1;
        receptive[i + 1] = 1;
        receptive[i - 1] = 1;
        receptive[i + w] = 1;
        receptive[i - w] = 1;
        receptive[i + 1 - w] = 1;
        receptive[i + w - 1] = 1;
        if (distance[i] > crystal.reach) crystal.reach = distance[i];
      }
      for (let j = 0; j < made; j++) {
        crystal.order[crystal.count] = frozen[j];
        crystal.reachWhen[crystal.count] = crystal.reach;
        crystal.count++;
      }
      crystal.steps++;
    },
  };
  return crystal;
}
