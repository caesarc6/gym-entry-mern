import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  followActionLabel,
  formatStatCount,
  profileMetaLine,
  visibleProfileText,
} from "./profileDisplay.js";

describe("profile display helpers", () => {
  it("hides stored placeholder copy", () => {
    assert.equal(visibleProfileText("No bio available"), "");
    assert.equal(visibleProfileText("Not set"), "");
    assert.equal(visibleProfileText("  Harbor Athletics  "), "Harbor Athletics");
  });

  it("joins goal and gym only when they are real values", () => {
    assert.equal(profileMetaLine("Build strength", "Harbor Athletics"), "Build strength · Harbor Athletics");
    assert.equal(profileMetaLine("Not set", "Not specified"), "");
    assert.equal(profileMetaLine("Stay consistent", ""), "Stay consistent");
  });

  it("formats large follower counts", () => {
    assert.equal(formatStatCount(48), "48");
    assert.equal(formatStatCount(12000), "12k");
    assert.equal(formatStatCount(-3), "0");
  });

  it("labels follow and edit actions", () => {
    assert.equal(followActionLabel({ isOwn: true }), "Edit profile");
    assert.equal(followActionLabel({ isFollowing: true }), "Following");
    assert.equal(followActionLabel({ hasFollowRequest: true }), "Cancel request");
    assert.equal(followActionLabel({}), "Follow");
  });
});
