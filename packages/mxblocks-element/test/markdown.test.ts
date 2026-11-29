import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_MARKDOWN, sanitizeMarkdown } from "../src/lib/markdown.ts";
import { parseBlock } from "../src/schema/index.ts";

const serialized = (source: string) => JSON.stringify(sanitizeMarkdown(source));

test("CommonMark renders emphasis, lists, code and http(s) links as typed data", () => {
  const result = serialized("# Heading\n\n**bold** and *emphasis* [link](https://example.org)\n\n1. item\n\n`code`");
  for (const tag of ["h1", "strong", "em", "a", "ol", "li", "code"]) {
    assert.ok(result.includes(`"tag":"${tag}"`), tag);
  }
  assert.ok(result.includes('"href":"https://example.org/"'));
});

test("raw script, HTML blocks and inline HTML never produce HTML nodes or attributes", () => {
  assert.deepEqual(sanitizeMarkdown('<script>alert("example")</script>'), []);
  assert.deepEqual(sanitizeMarkdown('<iframe src="https://example.org"></iframe>'), []);
  const result = serialized('hello <img src=x onerror=alert(1)> <b onclick="bad()">safe</b>');
  assert.ok(result.includes("safe"));
  for (const forbidden of ["onclick", "onerror", '"tag":"img"', '"tag":"b"', "<img", "<b"]) {
    assert.ok(!result.includes(forbidden), forbidden);
  }
});

test("unsafe and relative links preserve text but have no link target", () => {
  for (const destination of ["javascript:alert%281%29", "data:text/html,example", "vbscript:example", "/relative", "//example.org", "mailto:example@example.org", "java&#x73;cript:alert%281%29"]) {
    const result = serialized(`[safe text](${destination})`);
    assert.ok(result.includes("safe text"), destination);
    assert.ok(!result.includes('"href"'), destination);
  }
  assert.ok(serialized("[http](http://example.org)").includes('"href":"http://example.org/"'));
});

test("image syntax and reference images cannot create images or fetch URLs", () => {
  assert.ok(!serialized("before ![alt](https://example.org/image.png) after").includes("image.png"));
  assert.ok(!serialized("![alt][picture]\n\n[picture]: data:image/png;base64,AAAA").includes("data:"));
});

test("cap counts Unicode code points, refuses rather than truncates, and uses fallback", () => {
  assert.notEqual(sanitizeMarkdown("a".repeat(MAX_MARKDOWN)), null);
  assert.equal(sanitizeMarkdown("a".repeat(MAX_MARKDOWN + 1)), null);
  assert.notEqual(parseBlock({ type: "markdown", text: "🟢".repeat(MAX_MARKDOWN) }), null);
  assert.equal(parseBlock({ type: "markdown", text: "🟢".repeat(MAX_MARKDOWN + 1) }), null);
  assert.deepEqual(parseBlock({ type: "markdown", text: "a".repeat(MAX_MARKDOWN + 1), fallback: "Read outside" }), { type: "fallback", text: "Read outside" });
  assert.equal(parseBlock({ type: "markdown", text: " " }), null);
});

test("deeply nested input is bounded without throwing", () => {
  assert.doesNotThrow(() => sanitizeMarkdown("> ".repeat(1000) + "text"));
});
