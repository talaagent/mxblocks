import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ReadOnlyBlocks, parseRich } from "../dist/react.js";

test("non-mxc avatars cannot reach an image sink even when parsing is bypassed", () => {
  for (const url of ["https://example.org/avatar.png", "//example.org/avatar.png"]) {
    const payload = parseRich({"com.talaagent.mxblocks":{v:1,blocks:[{type:"card",title:"Example",author:{name:"Example Author"},fallback:"Example Author"}]}});
    assert.ok(payload);
    // Deliberately bypass the wire parser to test the renderer's own guard.
    payload.blocks[0].author.avatar = {url,size:20};
    const html = renderToStaticMarkup(createElement(ReadOnlyBlocks,{payload}));
    assert.ok(html.includes("mxblocks_avatarFallback"));
    assert.ok(!html.includes("<img"));
    assert.ok(!html.includes(url));
  }
});

test("copyable code and field values have accessible local copy labels",()=>{
 const payload=parseRich({"com.talaagent.mxblocks":{v:1,blocks:[{type:"code",code:"abc123",copyable:true,fallback:"abc123"},{type:"card",title:"Example",fields:[{label:"SHA",value:"def456",copyable:true}],fallback:"SHA def456"}]}});
 const html=renderToStaticMarkup(createElement(ReadOnlyBlocks,{payload}));
 assert.ok(html.includes('aria-label="Copy code"'));assert.ok(html.includes('aria-label="Copy SHA"'));
 assert.ok(html.includes("abc123"));assert.ok(html.includes("def456"));
});
