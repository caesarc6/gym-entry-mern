import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import path from "node:path";

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

describe("sanitize-html CommonJS load", () => {
  it("loads when require() of ES modules is disabled, matching Vercel", () => {
    const result = spawnSync(
      process.execPath,
      [
        "--no-experimental-require-module",
        "-e",
        [
          "const sanitizeHtml = require('sanitize-html');",
          "const out = sanitizeHtml('<b>x</b><script>alert(1)</script>', {",
          "  allowedTags: [],",
          "  allowedAttributes: {},",
          "  disallowedTagsMode: 'discard',",
          "});",
          "if (out !== 'x') {",
          "  console.error('unexpected sanitize output', JSON.stringify(out));",
          "  process.exit(2);",
          "}",
        ].join(""),
      ],
      { encoding: "utf8", cwd: backendRoot },
    );

    assert.equal(
      result.status,
      0,
      result.stderr || result.stdout || "sanitize-html failed to load",
    );
  });
});
