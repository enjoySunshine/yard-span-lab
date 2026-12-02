#!/usr/bin/env node
// Rehearsal lamps — replay the story beat by beat against the quadtree.
// Run: node scripts/rehearsal-lamps.mjs   (or: npm run rehearsal)
// Exits non-zero if any number in the story fails to hold.

import assert from "node:assert/strict";
import {quadtree} from "../src/index.js";

const A = [0, 0]; // 第一盏
const B = [6, 0]; // 第二盏
const C = [0, 9]; // 第三盏

const d2 = (p, l) => (p[0] - l[0]) ** 2 + (p[1] - l[1]) ** 2;
const area = (e) => (e[1][0] - e[0][0]) ** 2;

const tree = quadtree();
const log = [];

function settle(lamp, label) {
  tree.add(lamp);
  const e = tree.extent();
  const side = e[1][0] - e[0][0];
  const a = side * side;
  log.push(`${label} 钉在 (${lamp[0]}, ${lamp[1]})：方场 ${e[0]} 至 ${e[1]}，边长 ${side}，面积 ${a}`);
  return {e, side, area: a};
}

const s1 = settle(A, "第一盏");
assert.deepEqual(s1.e, [[0, 0], [1, 1]]);
assert.equal(s1.area, 1);

const s2 = settle(B, "第二盏");
assert.deepEqual(s2.e, [[0, 0], [8, 8]]);
assert.equal(s2.area, 64);
assert.equal(s2.area / s1.area, 64);

const s3 = settle(C, "第三盏");
assert.deepEqual(s3.e, [[0, 0], [16, 16]]);
assert.equal(s3.area, 256);
assert.equal(s3.area / s2.area, 4);

const spanX = Math.max(A[0], B[0], C[0]) - Math.min(A[0], B[0], C[0]);
const spanY = Math.max(A[1], B[1], C[1]) - Math.min(A[1], B[1], C[1]);
assert.equal(spanX, 6);
assert.equal(spanY, 9);
assert.equal(spanX * spanY, 54);
assert.equal(s3.area - spanX * spanY, 202);
log.push(`三盏紧矩形：横差 ${spanX}、竖差 ${spanY}，面积 ${spanX * spanY}；方场 ${s3.area} - 矩形 ${spanX * spanY} = 多出 ${s3.area - spanX * spanY}`);

const cells = new Map();
tree.visit((node, x0, y0, x1, y1) => {
  if (!node.length) cells.set(node.data.join(","), [x0, y0, x1, y1]);
});
assert.deepEqual(cells.get("0,0"), [0, 0, 4, 4]);
assert.deepEqual(cells.get("6,0"), [4, 0, 8, 4]);
assert.deepEqual(cells.get("0,9"), [0, 8, 8, 16]);
log.push("三格：(0,0)->[0,0]-[4,4]；(6,0)->[4,0]-[8,4]；(0,9)->[0,8]-[8,16]");

// 站位 (3,4)
const p1 = [3, 4];
const d1 = {A: d2(p1, A), B: d2(p1, B), C: d2(p1, C)};
assert.deepEqual(d1, {A: 25, B: 25, C: 34});
assert.equal(tree.find(3, 4, 5), undefined);
assert.deepEqual(tree.find(3, 4, 6), [6, 0]);
log.push(`站位 (3,4)：平方距离 ${JSON.stringify(d1)}；半径 5 摸不到；半径 6 归第二盏 (6,0)`);

// 站位 (2,8)
const p2 = [2, 8];
const d2v = {A: d2(p2, A), B: d2(p2, B), C: d2(p2, C)};
assert.deepEqual(d2v, {A: 68, B: 80, C: 5});
assert.deepEqual(tree.find(2, 8), [0, 9]);
log.push(`站位 (2,8)：平方距离 ${JSON.stringify(d2v)}；归第三盏 (0,9)`);

log.push("方场收到 0,0 至 16,16；半径 6 归 6,0；2,8 归 0,9。停住。");

console.log(log.join("\n"));
console.log("\n全部叙事数字核验通过。");
