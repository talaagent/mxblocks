import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAuthor, parseBadge } from "../src/schema/presentation.ts";
import { parseBlock } from "../src/schema/index.ts";

test("avatar projection rejects injected schemes, credentials and oversized dimensions", () => {
  for (const url of ["javascript:example", "data:image/svg+xml,example", "http://example.org/a", "https://user:pass@example.org/a", "mxc://example.org/../a"]) {
    assert.equal(parseAuthor({ name: "Example", avatar: { url } })?.avatar, null);
  }
  for (const size of [0, 65, 1.5, -1]) assert.equal(parseAuthor({name:"Example",avatar:{url:"https://example.org/a",size}})?.avatar,null);
  assert.equal(parseAuthor({name:"Example",avatar:{url:"https://example.org/"+"a".repeat(2048)}})?.avatar,null);
  for (const url of ["https://example.org/a", "mxc://example.org/a"]) assert.equal(parseAuthor({name:"Example",avatar:{url,size:64}})?.avatar?.size,64);
});

test("metadata stays text and old card renderers retain their original fields and fallback", () => {
  const wire = {type:"card",title:"Example",subtitle:"Open by Example",fields:[{label:"Status",value:"Open"}],layout:"compact-row",badge:{text:"<script>literal</script>",tone:"positive"},author:{name:"Example",detail:"Today"},fallback:"Example — Open by Example"};
  const parsed = parseBlock(wire);
  assert.equal(parsed?.type,"card");
  const {layout, badge, author, ...legacyWire} = wire;
  const legacy = parseBlock(legacyWire);
  assert.equal(legacy?.type,"card");
  if (parsed?.type === "card" && legacy?.type === "card") {
    assert.deepEqual(parsed.fields,legacy.fields);
    assert.equal(parsed.title,legacy.title);
    assert.equal(parsed.subtitle,legacy.subtitle);
    assert.equal(parsed.badge?.text,"<script>literal</script>");
    assert.equal(legacy.layout,"default");
    assert.equal(legacy.author,null);
  }
  assert.equal(legacyWire.fallback,"Example — Open by Example");
  assert.equal(parseBadge({text:"Open",tone:"invented"})?.tone,"neutral");
  // Older renderers also use the supplied fallback for higher block versions.
  assert.deepEqual(parseBlock({...wire,v:2}),{type:"fallback",text:wire.fallback});
});
