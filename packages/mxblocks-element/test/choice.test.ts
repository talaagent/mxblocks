import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseBlock } from "../src/schema/index.ts";

test("choice parses with stable options and falls back when unsupported or malformed", () => {
  const fixture = new URL(
    "../../../crates/mxblocks/tests/fixtures/rich/12-choice.json",
    import.meta.url,
  );
  const { blocks: [choice] } = JSON.parse(readFileSync(fixture, "utf8"));
  assert.deepEqual(parseBlock(choice), choice);
  assert.equal(parseBlock({ ...choice, mode: "multi", max_selections: 2 })?.type, "choice");
  const fallback = { type: "fallback", text: choice.fallback };
  assert.deepEqual(parseBlock({ ...choice, v: 2 }), fallback);
  assert.deepEqual(parseBlock({ ...choice, max_selections: 2 }), fallback);
  assert.deepEqual(parseBlock({ ...choice, options: [choice.options[0], choice.options[0]] }), fallback);
});
