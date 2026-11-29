import {test} from "node:test";
import assert from "node:assert/strict";
import {parseBlock} from "../src/schema/index.ts";
import {linkTarget} from "../src/lib/markdown.ts";

test("chip links reuse the Markdown URL validator narrowed to https",()=>{
 for(const url of ["http://example.org/a","javascript:alert(1)","data:text/html,example","//example.org/a","https://user:pass@example.org/a"]){
  assert.equal(linkTarget(url,true),undefined);
  const parsed=parseBlock({type:"sources",layout:"chips",sources:[{title:"Example",url}],fallback:"Example"});
  assert.deepEqual(parsed,{type:"fallback",text:"Example"});
 }
 assert.equal(linkTarget("https://example.org/a",true),"https://example.org/a");
 assert.equal(linkTarget("http://example.org/a"),"http://example.org/a");
 assert.equal(linkTarget("https://user:pass@example.org/a"),undefined);
});
test("approved fields retain legacy text and explicit text fallback",()=>{
 const examples=[{type:"card",title:"Example",time:{at:"2026-11-29T10:00:00Z",format:"relative"},fields:[{label:"Check",value:"Failed",tone:"negative"}],fallback:"Example · Check Failed"},{type:"markdown",text:"Example",preview_lines:3,expandable:false,fallback:"Example"},{type:"sources",layout:"chips",sources:[{title:"Example",url:"https://example.org/a"}],fallback:"Example"}];
 for(const wire of examples){
  const parsed=parseBlock(wire);assert.ok(parsed);
  assert.deepEqual(parseBlock({...wire,v:2}),{type:"fallback",text:wire.fallback});
 }
 const legacyCard=parseBlock({type:"card",title:"Example",fields:[{label:"Check",value:"Failed"}],fallback:"Example · Check Failed"});
 assert.equal(legacyCard?.type === "card" && legacyCard.fields[0].value,"Failed");
 const legacyMarkdown=parseBlock({type:"markdown",text:"Example",fallback:"Example"});
 assert.equal(legacyMarkdown?.type === "markdown" && legacyMarkdown.text,"Example");
 const legacySources=parseBlock({type:"sources",sources:[{title:"Example",url:"https://example.org/a"}],fallback:"Example"});
 assert.equal(legacySources?.type === "sources" && legacySources.sources[0].title,"Example");
});
