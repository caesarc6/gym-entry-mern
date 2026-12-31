import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  nearestSnap,
  projectMomentum,
  rubberband,
} from "./fluidMotion.js";

describe("fluid motion helpers", () => {
  it("projects farther when release velocity is higher", () => {
    const slow = projectMomentum(200);
    const fast = projectMomentum(1200);
    assert.ok(fast > slow);
    assert.ok(slow > 0);
  });

  it("rubber-bands with diminishing travel past the bound", () => {
    const near = rubberband(20, 200);
    const far = rubberband(120, 200);
    assert.ok(near > 0 && near < 20);
    assert.ok(far > near && far < 120);
    assert.equal(rubberband(-40, 200), -rubberband(40, 200));
  });

  it("snaps to the nearest projected target", () => {
    assert.equal(nearestSnap(18, [0, 100]), 0);
    assert.equal(nearestSnap(72, [0, 100]), 100);
  });
});
