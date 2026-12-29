import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createNavbarScrollState,
  nextNavbarScrollState,
  readScrollMetrics,
  resolvePageScroller,
} from "./navbarScroll.js";

function scrollThrough(positions, maxY = 2000, start = createNavbarScrollState()) {
  return positions.reduce(
    (state, y) => nextNavbarScrollState(state, y, maxY),
    start,
  );
}

describe("navbar scroll state", () => {
  it("shrinks when scrolling down and expands when scrolling up", () => {
    const down = scrollThrough([40, 100, 200, 400]);
    assert.equal(down.compact, true);
    const up = scrollThrough([390, 370], 2000, down);
    assert.equal(up.compact, false);
  });

  it("accumulates slow drags", () => {
    const steps = Array.from({ length: 30 }, (_, i) => 100 + i * 2);
    assert.equal(scrollThrough(steps, 2000, createNavbarScrollState(100)).compact, true);
  });

  it("ignores small jitter", () => {
    const down = scrollThrough([200, 400]);
    assert.equal(scrollThrough([394, 400, 392], 2000, down).compact, true);
    const idle = createNavbarScrollState(500);
    assert.equal(scrollThrough([510, 500, 515], 2000, idle).compact, false);
  });

  it("stays full near the top and on short pages", () => {
    assert.equal(scrollThrough([0, 30, 60]).compact, false);
    assert.equal(scrollThrough([50, 120], 140).compact, false);
    const down = scrollThrough([200, 400]);
    assert.equal(nextNavbarScrollState(down, 20, 2000).compact, false);
  });

  it("ignores rubber-band bounce at the bottom", () => {
    const bottom = scrollThrough([1800, 2000], 2000, createNavbarScrollState(1700));
    assert.equal(scrollThrough([2060, 2030, 2000], 2000, bottom).compact, true);
  });

  it("starts full after a reset mid-page", () => {
    const reset = createNavbarScrollState(800);
    assert.equal(nextNavbarScrollState(reset, 800, 2000).compact, false);
    assert.equal(nextNavbarScrollState(reset, 900, 2000).compact, true);
  });
});

describe("navbar page scroller", () => {
  const root = { scrollTop: 120, scrollHeight: 2000, clientHeight: 800 };
  const body = { nodeType: 1, tagName: "BODY" };
  const doc = { documentElement: root, scrollingElement: root, body };
  const win = {
    document: doc,
    innerHeight: 800,
    innerWidth: 400,
    scrollY: 120,
    getComputedStyle: () => ({ overflowY: "visible" }),
  };
  const element = (overrides = {}) => ({
    nodeType: 1,
    tagName: "DIV",
    clientHeight: 800,
    clientWidth: 400,
    scrollTop: 300,
    scrollHeight: 2400,
    closest: () => null,
    ...overrides,
  });

  it("uses the window for document scrolling", () => {
    assert.equal(resolvePageScroller(doc, win), win);
    assert.equal(resolvePageScroller(root, win), win);
    assert.equal(resolvePageScroller(body, win), win);
    assert.deepEqual(readScrollMetrics(win, win), { y: 120, maxY: 1200 });
  });

  it("uses a large inner page container", () => {
    const inner = element();
    assert.equal(resolvePageScroller(inner, win), inner);
    assert.deepEqual(readScrollMetrics(inner, win), { y: 300, maxY: 1600 });
  });

  it("ignores small lists, form fields, and overlays", () => {
    assert.equal(resolvePageScroller(element({ clientHeight: 200 }), win), null);
    assert.equal(resolvePageScroller(element({ clientWidth: 150 }), win), null);
    assert.equal(resolvePageScroller(element({ tagName: "TEXTAREA" }), win), null);
    assert.equal(resolvePageScroller(element({ closest: () => ({}) }), win), null);
  });
});
