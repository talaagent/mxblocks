import { test } from "node:test";
import assert from "node:assert/strict";
import { parseBlock } from "../src/schema/index.ts";
import { readOnlyBlocks } from "../src/read-only.ts";

test("read-only blocks remove prompts and nested card actions without mutating input", () => {
  const action = { label: "Send", action: { type: "send", body: "example" } };
  const blocks = [
    parseBlock({ type: "buttons", buttons: [action] }),
    parseBlock({ type: "chips", chips: [action] }),
    parseBlock({ type: "card", title: "Example", actions: [action] }),
    parseBlock({ type: "cards", cards: [{ title: "Example", actions: [action] }] }),
    parseBlock({ type: "details", summary: "Details", body: "**literal**" }),
  ].filter((block) => block !== null);
  const original = structuredClone(blocks);
  const display = readOnlyBlocks(blocks);
  assert.deepEqual(display.map((block) => block.type), ["card", "cards", "details"]);
  assert.deepEqual(blocks, original);
  const [card, cards, details] = display;
  assert.ok(card?.type === "card" && card.actions.length === 0);
  assert.ok(cards?.type === "cards" && cards.cards.every((item) => item.actions.length === 0));
  assert.ok(details?.type === "details" && details.body === "**literal**");
});
