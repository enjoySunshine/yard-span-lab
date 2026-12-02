import assert from "node:assert";
import {it} from "vitest";
import {quadtree} from "d3-quadtree";

// Rehearsal lamps — the story's ledger, executable against the quadtree.
//
// Three lamps are nailed one after another (each settled before the next):
//   first  A = [0, 0]   (nail order 0)
//   second B = [6, 0]   (nail order 1)
//   third  C = [0, 9]   (nail order 2)
// The square field opens by the quadtree's cover-doubling rule: the first
// point floors the initial extent to a unit square, and each later point
// doubles the side until it is covered, keeping the lower-left corner fixed.

const A = [0, 0];
const B = [6, 0];
const C = [0, 9];
const LAMPS = [A, B, C];

function squaredDistance(p, lamp) {
  const dx = p[0] - lamp[0];
  const dy = p[1] - lamp[1];
  return dx * dx + dy * dy;
}

// Build the tree exactly as the story tells it: one lamp at a time, in order.
function buildRehearsalTree() {
  const tree = quadtree();
  const extents = [];
  tree.add(A);
  extents.push(tree.extent());
  tree.add(B);
  extents.push(tree.extent());
  tree.add(C);
  extents.push(tree.extent());
  return {tree, extents};
}

// Collect the terminal leaf region (the cell each lamp occupies) as
// [x0, y0, x1, y1] in field coordinates.
function leafCells(tree) {
  const cells = new Map();
  tree.visit((node, x0, y0, x1, y1) => {
    if (!node.length) cells.set(node.data.join(","), [x0, y0, x1, y1]);
  });
  return cells;
}

it("opens the field one square at a time: 1x1, then 8x8, then 16x16", () => {
  const {extents} = buildRehearsalTree();

  assert.deepStrictEqual(extents[0], [[0, 0], [1, 1]]);
  assert.deepStrictEqual(extents[1], [[0, 0], [8, 8]]);
  assert.deepStrictEqual(extents[2], [[0, 0], [16, 16]]);

  const sides = extents.map(extent => extent[1][0] - extent[0][0]);
  assert.deepStrictEqual(sides, [1, 8, 16]);

  const areas = sides.map(side => side * side);
  assert.deepStrictEqual(areas, [1, 64, 256]);

  // The second square's area is 64x the first; the third is 4x the second.
  assert.strictEqual(areas[1] / areas[0], 64);
  assert.strictEqual(areas[2] / areas[1], 4);
});

it("keeps the lower-left corner at (0,0) while the right/top edges spread", () => {
  const {extents} = buildRehearsalTree();

  for (const extent of extents) {
    assert.deepStrictEqual(extent[0], [0, 0]);
  }

  // The second lamp's horizontal 6 crosses the first block's right edge 1;
  // doubling the side 1 -> 2 -> 4 -> 8 lands the right edge at 8.
  assert.strictEqual(extents[1][1][0], 8);
  assert.strictEqual(extents[1][0][1], 0); // its vertical is still 0; bottom stays

  // The third lamp's vertical 9 is one above the second block's top edge 8;
  // one more doubling spreads the top (and right) edge to 16.
  assert.strictEqual(extents[2][1][1], 16);
  assert.strictEqual(extents[2][1][0], 16);
});

it("the tight rectangle around the three lamps spans 6 by 9 and leaves 202", () => {
  const xs = LAMPS.map(p => p[0]);
  const ys = LAMPS.map(p => p[1]);
  const spanX = Math.max(...xs) - Math.min(...xs);
  const spanY = Math.max(...ys) - Math.min(...ys);

  assert.strictEqual(Math.min(...xs), 0);
  assert.strictEqual(Math.max(...xs), 6);
  assert.strictEqual(Math.min(...ys), 0);
  assert.strictEqual(Math.max(...ys), 9);
  assert.strictEqual(spanX, 6);
  assert.strictEqual(spanY, 9);

  const tightArea = spanX * spanY;
  assert.strictEqual(tightArea, 54);

  const fieldArea = 16 * 16;
  assert.strictEqual(fieldArea, 256);
  assert.strictEqual(fieldArea - tightArea, 202);
});

it("gives each lamp exactly the cell the story draws", () => {
  const {tree} = buildRehearsalTree();
  const cells = leafCells(tree);

  assert.strictEqual(cells.size, 3);
  assert.deepStrictEqual(cells.get("0,0"), [0, 0, 4, 4]);
  assert.deepStrictEqual(cells.get("6,0"), [4, 0, 8, 4]);
  assert.deepStrictEqual(cells.get("0,9"), [0, 8, 8, 16]);

  // The average of 0 and 8 is 4: the boundary between the first two cells.
  assert.strictEqual((0 + 8) / 2, 4);
  // The average of 0 and 16 is 8: the field's horizontal/vertical split and
  // the edge the third cell starts on.
  assert.strictEqual((0 + 16) / 2, 8);

  // The third cell stops at horizontal 8 while the field reaches 16:
  // the whole right half x in [8, 16] holds no lamp.
  const cCell = cells.get("0,9");
  assert.strictEqual(cCell[2], 8);
  assert.strictEqual(tree.extent()[1][0], 16);
});

it("at stand (3,4) the squared distances are 25, 25 and 34", () => {
  const stand = [3, 4];

  assert.strictEqual(squaredDistance(stand, A), 3 * 3 + 4 * 4); // 25
  assert.strictEqual(squaredDistance(stand, B), (6 - 3) ** 2 + (0 - 4) ** 2); // 25
  assert.strictEqual(squaredDistance(stand, C), (0 - 3) ** 2 + (9 - 4) ** 2); // 34

  assert.deepStrictEqual(
    LAMPS.map(lamp => squaredDistance(stand, lamp)),
    [25, 25, 34]
  );

  // The third lamp is 9 farther in squared distance than the first two.
  assert.strictEqual(34 - 25, 9);
});

it("radius 5 touches no lamp: equality of squared distance is not enough", () => {
  const {tree} = buildRehearsalTree();

  // 5^2 = 25; the first two lamps sit exactly on that circle and find()
  // only accepts d2 < radius (strict), so nothing is reached.
  assert.strictEqual(5 * 5, 25);
  assert.strictEqual(25 < 25, false);
  assert.strictEqual(34 < 25, false);
  assert.strictEqual(tree.find(3, 4, 5), undefined);
});

it("radius 6 assigns stand (3,4) to the second lamp (6,0)", () => {
  const {tree} = buildRehearsalTree();

  // 6^2 = 36: margins 36 - 25 = 11 and 36 - 34 = 2.
  assert.strictEqual(6 * 6, 36);
  assert.strictEqual(36 - 25, 11);
  assert.strictEqual(36 - 34, 2);

  assert.deepStrictEqual(tree.find(3, 4, 6), [6, 0]);

  // The 25/25 tie between the first and second lamp is resolved by the
  // traversal's closest-quadrant-first order with strict `<` replacement:
  // the second lamp is visited first and keeps the stand.
  assert.deepStrictEqual(tree.find(3, 4), [6, 0]);
});

it("at stand (2,8) the third lamp (0,9) is nearest with squared distance 5", () => {
  const stand = [2, 8];

  assert.strictEqual(squaredDistance(stand, C), (2 - 0) ** 2 + (8 - 9) ** 2); // 5
  assert.strictEqual(squaredDistance(stand, A), (2 - 0) ** 2 + (8 - 0) ** 2); // 68
  assert.strictEqual(squaredDistance(stand, B), (2 - 6) ** 2 + (8 - 0) ** 2); // 80

  const dists = LAMPS.map(lamp => squaredDistance(stand, lamp));
  assert.deepStrictEqual(dists, [68, 80, 5]);
  assert.strictEqual(squaredDistance(stand, C), Math.min(...dists));

  const {tree} = buildRehearsalTree();
  assert.deepStrictEqual(tree.find(2, 8), [0, 9]);
  assert.deepStrictEqual(tree.find(2, 8, 6), [0, 9]);
});

it("stands (2,8) exactly on the third cell's edge at vertical 8", () => {
  const stand = [2, 8];
  const {tree} = buildRehearsalTree();
  const cCell = leafCells(tree).get("0,9");

  // Cell C is drawn from (0,8) to (8,16); the stand's vertical is the
  // boundary value 8 and its horizontal 2 lies between the cell's left
  // and right edges.
  assert.strictEqual(stand[1], cCell[1]);
  assert.ok(cCell[0] <= stand[0] && stand[0] <= cCell[2]);
  assert.deepStrictEqual(tree.find(2, 8), [0, 9]);
});

it("settles at the final state: field [0,0]-[16,16], three lamps in order", () => {
  const {tree} = buildRehearsalTree();

  assert.deepStrictEqual(tree.extent(), [[0, 0], [16, 16]]);
  assert.strictEqual(tree.size(), 3);
  assert.deepStrictEqual(tree.data(), [[0, 0], [6, 0], [0, 9]]);
});
