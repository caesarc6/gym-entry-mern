import assert from "node:assert/strict";
import test from "node:test";
import {
  LEGACY_DEFAULT_POST_IMAGE,
  defaultPostImageUrl,
  isPlaceholderPostImage,
  postImageSrc,
} from "./defaultPostImage.js";

test("treats empty and legacy placeholder posts as default art", () => {
  assert.equal(isPlaceholderPostImage(""), true);
  assert.equal(isPlaceholderPostImage(null), true);
  assert.equal(isPlaceholderPostImage(LEGACY_DEFAULT_POST_IMAGE), true);
  assert.equal(
    isPlaceholderPostImage("data:image/svg+xml,<svg>No Image</svg>"),
    true,
  );
  assert.equal(isPlaceholderPostImage("https://cdn.example/post.jpg"), false);
});

test("resolves missing photos to the local theme default", () => {
  const light = defaultPostImageUrl("light");
  const night = defaultPostImageUrl("dark");
  assert.match(light, /defaultBg/);
  assert.match(night, /defaultBgNight/);
  assert.equal(postImageSrc("", "light"), light);
  assert.equal(postImageSrc(LEGACY_DEFAULT_POST_IMAGE, "dark"), night);
  assert.equal(
    postImageSrc("https://cdn.example/post.jpg", "light"),
    "https://cdn.example/post.jpg",
  );
});
