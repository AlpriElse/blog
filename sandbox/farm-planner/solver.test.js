const { test } = require("node:test");
const assert = require("node:assert/strict");
const Farm = require("./solver");
const highs = require("highs")();
const solve = config => Farm.solve(config, () => highs, 5);

test("actual range including cardinal and diagonal boundaries", () => {
  const f = Farm.field({ w: 17, h: 17 }),
    center = 8 * 17 + 8;
  assert.equal(f.wet[center].length, 8);
  assert.equal(f.safe[center].length, 248);
  assert.deepEqual(
    Array.from(
      { length: 9 },
      (_, dy) =>
        f.safe[center].filter(i => Math.floor(i / 17) === 8 + dy).length
    ),
    [16, 17, 17, 17, 17, 15, 13, 11, 9]
  );
  assert.equal(f.wet[0].length, 3);
  assert.ok(!f.safe[center].includes(center));
  assert.ok(Farm.protects(6, 6) && Farm.protects(8, 4));
  assert.ok(!Farm.protects(7, 6) && !Farm.protects(8, 5));
});

test("12x12 and repeated modules get a matching proof", async () => {
  for (const [w, h, c, s, hats] of [
    [12, 12, 127, 16, 1],
    [24, 12, 254, 32, 2],
    [18, 12, 190, 24, 2],
    [9, 9, 71, 9, 1],
    [15, 15, 198, 25, 2],
    [3, 3, 7, 1, 1],
  ]) {
    const r = await solve({ w, h });
    assert.equal(r.optimal, true);
    assert.deepEqual([r.crops, r.sprinklers, r.scarecrows], [c, s, hats]);
    if (w === 12) {
      assert.equal(r.tiles[5 * w + 5], "H");
      for (let y = 1; y < h; y += 3)
        for (let x = 1; x < w; x += 3) assert.equal(r.tiles[y * w + x], "S");
    }
  }
});

test("mixed integer search improves on lattice layouts and observes limits", async () => {
  const r = await solve({ w: 10, h: 10 });
  assert.equal(r.method, "mip");
  assert.equal(r.optimal, true);
  assert.deepEqual([r.crops, r.sprinklers, r.scarecrows], [84, 12, 1]);
  const budget = await solve({ w: 12, h: 12, sprinklers: 10, scarecrows: 1 });
  assert.equal(budget.crops, 80);
  assert.equal(budget.scarecrows, 1);
  const none = await solve({ w: 4, h: 5, scarecrows: 0 });
  assert.deepEqual(none.tiles, Array(20).fill("."));
  const path = await solve({ w: 7, h: 3, blocked: [3, 10, 17] });
  assert.deepEqual([path.crops, path.sprinklers, path.scarecrows], [15, 2, 1]);
  assert.deepEqual(
    [3, 10, 17].map(i => path.tiles[i]),
    ["#", "#", "#"]
  );
});

// Independently enumerate every assignment of empty/sprinkler/scarecrow.
// Every eligible spare tile then becomes a crop.
function bruteForce({
  w,
  h,
  sprinklers = Infinity,
  scarecrows = Infinity,
  blocked = [],
}) {
  const open = Array.from({ length: w * h }, (_, i) => i).filter(
    i => !blocked.includes(i)
  );
  const S = [],
    H = [],
    empty = [];
  let best = 0;
  function visit(d) {
    if (d === open.length) {
      const crops = empty.filter(
        t =>
          H.some(i => {
            const dx = Math.abs((i % w) - (t % w)),
              dy = Math.abs(Math.floor(i / w) - Math.floor(t / w));
            return Math.max(dx, dy) <= 8 && dx + dy <= 12;
          }) &&
          S.some(
            i =>
              Math.abs((t % w) - (i % w)) <= 1 &&
              Math.abs(Math.floor(t / w) - Math.floor(i / w)) <= 1
          )
      );
      best = Math.max(best, crops.length * (w * h + 1) - S.length - H.length);
      return;
    }
    for (const a of [S, H, empty]) {
      if (
        (a === S && S.length >= sprinklers) ||
        (a === H && H.length >= scarecrows)
      )
        continue;
      a.push(open[d]);
      visit(d + 1);
      a.pop();
    }
  }
  visit(0);
  return best;
}

test("optima agree with exhaustive enumeration on tiny fields and path masks", async () => {
  const configs = [
    { w: 1, h: 1 },
    { w: 3, h: 3 },
    { w: 2, h: 5 },
    { w: 5, h: 2, sprinklers: 1 },
  ];
  for (let mask = 0; mask < 64; mask++) {
    const blocked = Array.from({ length: 6 }, (_, i) => i).filter(
      i => mask & (1 << i)
    );
    configs.push({ w: 3, h: 2, blocked });
  }
  for (const keep of [
    [0, 1, 2, 3, 19, 20, 21, 41, 42],
    [18, 37, 38, 110, 111, 151, 170, 189, 208, 209],
  ]) {
    const blocked = Array.from({ length: 19 * 11 }, (_, i) => i).filter(
      i => !keep.includes(i)
    );
    configs.push({ w: 19, h: 11, scarecrows: 1, blocked });
  }
  for (const c of configs) {
    const r = await solve(c);
    assert.equal(r.optimal, true);
    assert.equal(r.score, bruteForce(c), JSON.stringify(c));
  }
});

test("a short search keeps a feasible layout and does not claim a proof", async () => {
  const config = { w: 10, h: 10 };
  const r = await Farm.solve(config, () => highs, 0);
  assert.equal(r.optimal, false);
  assert.ok(r.score >= Farm.seed(Farm.field(config)).score);
});

test("invalid dimensions and limits are rejected", async () => {
  for (const bad of [
    { w: 0 },
    { h: -1 },
    { sprinklers: -1 },
    { blocked: [4] },
    { w: 37 },
    { h: 2.5 },
  ]) {
    await assert.rejects(solve({ w: 2, h: 2, ...bad }));
  }
});
