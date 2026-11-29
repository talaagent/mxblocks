import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAuthor, parseBadge } from "../src/schema/presentation.ts";
import { parseBlock } from "../src/schema/index.ts";

test("avatar projection rejects injected schemes, credentials and oversized dimensions", () => {
  for (const url of ["https://example.org/a", "//example.org/a", "javascript:example", "data:image/svg+xml,example", "http://example.org/a", "https://user:pass@example.org/a", "mxc://example.org/../a"]) {
    assert.equal(parseAuthor({ name: "Example", avatar: { url } })?.avatar, null);
  }
  for (const size of [0, 65, 1.5, -1]) assert.equal(parseAuthor({name:"Example",avatar:{url:"mxc://example.org/a",size}})?.avatar,null);
  assert.equal(parseAuthor({name:"Example",avatar:{url:"https://example.org/"+"a".repeat(2048)}})?.avatar,null);
  for (const url of ["mxc://example.org/a"]) assert.equal(parseAuthor({name:"Example",avatar:{url,size:64}})?.avatar?.size,64);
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

test("author time is parsed while legacy detail and text fallback survive", () => {
  const block = { type:"card", title:"Example", author:{name:"Example",detail:"Nov 29",at:"2026-11-29T09:00:00Z"}, fallback:"Example · Nov 29" };
  const parsed = parseBlock(block);
  assert.equal(parsed?.type === "card" && parsed.author?.at, Date.parse("2026-11-29T09:00:00Z"));
  const legacy = parseBlock({...block,author:{name:"Example",detail:"Nov 29"}});
  assert.equal(legacy?.type === "card" && legacy.author?.detail,"Nov 29");
  assert.deepEqual(parseBlock({...block,v:2}),{type:"fallback",text:block.fallback});
});

test("Markdown preview cap degrades to the full original text and fallback", () => {
  for (const count of [1,20]) {
    const block = {type:"markdown",text:"Full **example** description",preview_lines:count,fallback:"Full example description"};
    const parsed = parseBlock(block);
    assert.equal(parsed?.type === "markdown" && parsed.preview_lines,count);
    const legacy = parseBlock({type:"markdown",text:block.text,fallback:block.fallback});
    assert.equal(legacy?.type === "markdown" && legacy.text,block.text);
    assert.deepEqual(parseBlock({...block,v:2}),{type:"fallback",text:block.fallback});
  }
  for (const count of [0,21,1.5,"3"]) {
    const parsed = parseBlock({type:"markdown",text:"Example",preview_lines:count});
    assert.equal(parsed?.type === "markdown" && parsed.preview_lines,null);
  }
});

test("closed field icons preserve label/value for old renderers and fallback", () => {
  for (let level=0;level<=4;level++) {
    const block = {type:"card",title:"Example",fields:[{label:"Level",value:"High",icon:`signal-${level}`}],fallback:"Level: High"};
    const parsed=parseBlock(block);
    assert.equal(parsed?.type === "card" && parsed.fields[0].icon,`signal-${level}`);
    const legacy=parseBlock({...block,fields:[{label:"Level",value:"High"}]});
    assert.deepEqual(legacy?.type === "card" && legacy.fields,[{label:"Level",value:"High"}]);
    assert.deepEqual(parseBlock({...block,v:2}),{type:"fallback",text:block.fallback});
  }
  const unknown=parseBlock({type:"card",title:"Example",fields:[{label:"Level",value:"High",icon:"<svg>"}]});
  assert.equal(unknown?.type === "card" && unknown.fields[0].icon,undefined);
});

 test("author time refuses numeric text and out of range values", () => {
  for (const at of ["09:00:00", String(946_684_800_000), "1999-12-31", "2200-01-01", 946_684_799_999, 7_258_118_400_000])
    assert.equal(parseAuthor({name:"Example",at})?.at,null);
 });

test("urgent degrades to existing field text and fallback", () => {
 const block={type:"card",title:"Example",fields:[{label:"Level",value:"Urgent",icon:"urgent"}],fallback:"Level: Urgent"};
 const parsed=parseBlock(block);
 assert.equal(parsed?.type === "card" && parsed.fields[0].icon,"urgent");
 const legacy=parseBlock({...block,fields:[{label:"Level",value:"Urgent"}]});
 assert.deepEqual(legacy?.type === "card" && legacy.fields,[{label:"Level",value:"Urgent"}]);
 assert.deepEqual(parseBlock({...block,v:2}),{type:"fallback",text:block.fallback});
});
