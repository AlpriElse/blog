// Coordinates in the solver are zero-based, row-major. The map shows one-based coordinates.
const Farm = (() => {
  const MAX = 36;
  const range = n => Array.from({ length: n }, (_, i) => i);
  const score = (n, crops, gear) => (n + 1) * crops - gear;
  const protects = (dx, dy) => dx * dx + dy * dy < 81;
  const waters = (dx, dy) => Math.max(Math.abs(dx), Math.abs(dy)) === 1;

  function field({ w, h, blocked = [], sprinklers = null, scarecrows = null }) {
    const n = w * h;
    if (
      ![w, h].every(d => Number.isInteger(d) && d > 0 && d <= MAX) ||
      ![sprinklers, scarecrows].every(
        k => k === null || (Number.isInteger(k) && k >= 0)
      ) ||
      !blocked.every(i => Number.isInteger(i) && i >= 0 && i < n)
    ) {
      throw new Error("Invalid field dimensions, limits or reserved tiles.");
    }
    const closed = new Set(blocked);
    const sites = range(n).filter(i => !closed.has(i));
    const wet = range(n).map(() => []),
      safe = range(n).map(() => []);
    const colors = Array(9).fill(0);
    for (const t of sites) {
      const x = t % w,
        y = Math.floor(t / w);
      colors[(x % 3) + (y % 3) * 3]++;
      for (let dy = -8; dy <= 8; dy++) {
        for (let dx = -8; dx <= 8; dx++) {
          const i = t + dy * w + dx;
          if (
            x + dx < 0 ||
            x + dx >= w ||
            y + dy < 0 ||
            y + dy >= h ||
            t === i ||
            closed.has(i)
          )
            continue;
          if (waters(dx, dy)) wet[t].push(i);
          if (protects(dx, dy)) safe[t].push(i);
        }
      }
    }
    return {
      n,
      w,
      h,
      sites,
      wet,
      safe,
      colors,
      sMax: Math.min(n, sprinklers ?? n),
      hMax: Math.min(n, scarecrows ?? n),
    };
  }

  // At most one tile per (x mod 3, y mod 3) class in each 3x3 footprint,
  // including the sprinkler. Also bound by free space and scarecrow reach.
  function upperBound(f) {
    const { n, colors, sites, sMax, hMax, safe } = f;
    const maxReach = Math.max(0, ...sites.map(i => safe[i].length));
    let best = 0;
    if (maxReach) {
      for (let s = 1; s <= sMax; s++) {
        const watered =
          colors.reduce((sum, count) => sum + Math.min(count, s), 0) - s;
        for (
          let h = 1;
          h <= Math.min(hMax, Math.ceil(sites.length / maxReach));
          h++
        ) {
          // With a single circular guard zone, a sprinkler outside it can
          // water at most four protected neighbors (one in each opposite pair).
          // For k outside sprinklers: C <= maxReach - s + k and C <= 8s - 4k.
          const protectedLimit =
            h === 1
              ? Math.min(maxReach, Math.floor((4 * maxReach + 4 * s) / 5))
              : h * maxReach;
          const crops = Math.min(watered, protectedLimit, sites.length - s - h);
          best = Math.max(best, score(n, crops, s + h));
        }
      }
    }
    return best;
  }

  // Reconstruct and verify every harvestable tile from equipment alone.
  function evaluate(f, S, H) {
    const { sites, n, wet, safe } = f;
    const tiles = Array(n).fill("#");
    for (const i of sites) tiles[i] = ".";
    if (S.length > f.sMax || H.length > f.hMax)
      throw Error("Equipment limit exceeded.");
    for (const group of [S, H]) {
      for (const i of group) {
        if (tiles[i] !== ".") throw Error("Invalid equipment placement.");
        tiles[i] = group === S ? "S" : "H";
      }
    }
    let crops = 0;
    for (const t of sites) {
      if (
        tiles[t] === "." &&
        wet[t].some(i => tiles[i] === "S") &&
        safe[t].some(i => tiles[i] === "H")
      ) {
        tiles[t] = "C";
        crops++;
      }
    }
    return {
      tiles,
      crops,
      sprinklers: S.length,
      scarecrows: H.length,
      score: score(n, crops, S.length + H.length),
    };
  }

  // Try splitting a watered rectangle into equally sized regions. Put
  // each scarecrow as close as possible to its region's center, away
  // from sprinklers, and check even the most distant corner.
  function regions(f, used) {
    const { w, h, hMax, sites } = f;
    if (
      sites.length !== w * h ||
      used.size !== Math.ceil(w / 3) * Math.ceil(h / 3)
    )
      return null;
    let best = null;
    for (let across = 1; across <= Math.ceil(w / 6); across++) {
      for (let down = 1; down <= Math.ceil(h / 6); down++) {
        if (across * down > hMax || (best && across * down >= best.length))
          continue;
        const plan = [];
        for (let a = 0; a < across; a++) {
          for (let b = 0; b < down; b++) {
            const x0 = Math.floor((a * w) / across),
              x1 = Math.floor(((a + 1) * w) / across) - 1;
            const y0 = Math.floor((b * h) / down),
              y1 = Math.floor(((b + 1) * h) / down) - 1;
            let near = Infinity,
              at;
            for (let y = y0; y <= y1; y++) {
              for (let x = x0; x <= x1; x++) {
                const d = (2 * x - x0 - x1) ** 2 + (2 * y - y0 - y1) ** 2;
                if (
                  !used.has(y * w + x) &&
                  d < near &&
                  protects(Math.max(x - x0, x1 - x), Math.max(y - y0, y1 - y))
                ) {
                  near = d;
                  at = y * w + x;
                }
              }
            }
            if (at !== undefined) plan.push(at);
          }
        }
        if (plan.length === across * down) best = plan;
      }
    }
    return best;
  }

  // Build a feasible start. Try lattice placements first, then fill gaps around paths.
  function seed(f) {
    const { w, h, n, sites, wet, safe, sMax, hMax } = f;
    const middle = i =>
      ((i % w) - (w - 1) / 2) ** 2 + (Math.floor(i / w) - (h - 1) / 2) ** 2;
    const ordered = [...sites].sort((i, j) => middle(i) - middle(j));
    const axis = length =>
      range(Math.ceil(length / 3)).map(i => Math.min(3 * i + 1, length - 1));
    const lattice = new Set(axis(h).flatMap(y => axis(w).map(x => y * w + x)));
    const soaked = new Uint8Array(n),
      guarded = new Uint8Array(n);
    const S = [],
      H = [];
    if (!sMax || !hMax) return evaluate(f, S, H);
    while (S.length < sMax) {
      let at,
        gain = 0;
      for (const i of ordered) {
        let add = -soaked[i];
        for (const j of wet[i]) add += 1 - soaked[j];
        if (
          add > gain ||
          (add === gain && add > 0 && lattice.has(i) && !lattice.has(at))
        ) {
          gain = add;
          at = i;
        }
        if (gain === 8 && lattice.has(at)) break;
      }
      if (!gain) break;
      S.push(at);
      soaked[at] = 1;
      for (const j of wet[at]) soaked[j] = 1;
    }
    for (const i of S) soaked[i] = 0;
    const used = new Set(S);
    let best = evaluate(f, [], []);
    function protectAt(i) {
      H.push(i);
      used.add(i);
      soaked[i] = 0;
      for (const j of safe[i]) guarded[j] = 1;
    }
    const partition = regions(f, used);
    if (partition) {
      partition.forEach(protectAt);
    } else {
      while (H.length < hMax) {
        let at,
          gain = 0;
        for (const i of ordered) {
          if (used.has(i)) continue;
          let add = -(soaked[i] && guarded[i]);
          for (const j of safe[i]) add += soaked[j] && !guarded[j];
          if (add > gain) {
            gain = add;
            at = i;
          }
        }
        if (!gain) break;
        protectAt(at);
      }
    }
    // A tight scarecrow budget may leave some sprinklers with no protected crops.
    const useful = S.filter(i => wet[i].some(j => soaked[j] && guarded[j]));
    const start = evaluate(f, useful, H);
    if (start.score > best.score) best = start;
    return best;
  }

  // Binary constraint optimization. Column blocks are crops C, sprinklers S,
  // scarecrows H. A gain of one crop outweighs the cost of all equipment.
  function modelData(f, highs) {
    const { n, sites, wet, safe, sMax, hMax } = f;
    const colCost = Array(3 * n)
      .fill(-1)
      .fill(n + 1, 0, n);
    const colUpper = Array(3 * n).fill(0);
    const indices = [],
      values = [],
      starts = [0],
      rowUpper = [];
    function row(bound, positive, negative = []) {
      for (const i of positive) {
        indices.push(i);
        values.push(1);
      }
      for (const i of negative) {
        indices.push(i);
        values.push(-1);
      }
      starts.push(indices.length);
      rowUpper.push(bound);
    }
    const S = i => n + i,
      H = i => 2 * n + i;
    for (const i of sites) {
      colUpper[i] = colUpper[S(i)] = colUpper[H(i)] = 1;
      row(1, [i, S(i), H(i)]); // A tile can have only one use.
      row(0, [i], wet[i].map(S)); // C_i <= total adjacent sprinklers
      row(0, [i], safe[i].map(H)); // C_i <= total scarecrows in range
    }
    if (sMax < sites.length) row(sMax, sites.map(S));
    if (hMax < sites.length) row(hMax, sites.map(H));
    const numRows = rowUpper.length,
      numCols = 3 * n;
    return {
      numCols,
      numRows,
      sense: highs.constants.objectiveSense.maximize,
      colCost,
      colLower: Array(numCols).fill(0),
      colUpper,
      integrality: Array(numCols).fill(highs.constants.variableType.integer),
      rowLower: Array(numRows).fill(-highs.infinity),
      rowUpper,
      matrix: { format: "csr", numRows, numCols, starts, indices, values },
    };
  }

  async function solve(config, loadHighs, seconds = 5) {
    const f = field(config),
      { n, sites } = f;
    const upper = upperBound(f);
    const start = seed(f);
    if (start.score === upper)
      return { ...start, optimal: true, method: "bound" };
    const highs = await loadHighs();
    const model = highs.createModel(modelData(f, highs));
    try {
      model.options.set({
        output_flag: false,
        time_limit: seconds,
        mip_rel_gap: 0,
        mip_abs_gap: 0,
      });
      const colValue = ["C", "S", "H"].flatMap(mark =>
        start.tiles.map(t => +(t === mark))
      );
      model.setSolution({ colValue });
      model.run();
      let best = start;
      if (
        model.info.get("primal_solution_status") ===
        highs.constants.solutionStatus.feasible
      ) {
        const x = model.getSolution().colValue;
        const result = evaluate(
          f,
          sites.filter(i => x[n + i] > 0.5),
          sites.filter(i => x[2 * n + i] > 0.5)
        );
        if (result.score > best.score) best = result;
      }
      const optimal =
        best.score === upper ||
        model.getModelStatus() === highs.constants.modelStatus.optimal;
      return { ...best, optimal, method: "mip" };
    } finally {
      model.dispose();
    }
  }
  return { solve, field, upperBound, seed, evaluate, protects, waters, MAX };
})();
if (typeof module !== "undefined") module.exports = Farm;
