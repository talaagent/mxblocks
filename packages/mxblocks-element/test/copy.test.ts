import {test} from "node:test";
import assert from "node:assert/strict";
import {copyDisplayedText} from "../src/lib/copy.ts";
import {parseBlock} from "../src/schema/index.ts";
test("clipboard receives exactly displayed text",async()=>{
 const values:string[]=[];
 const displayed="abc123\n<literal>";
 await copyDisplayedText(displayed,{writeText:async(text)=>{values.push(text);}});
 assert.deepEqual(values,[displayed]);
});
test("copyable degrades to original values and fallback",()=>{
 for(const wire of [{type:"code",code:"abc123",copyable:true,fallback:"abc123"},{type:"card",title:"Example",fields:[{label:"SHA",value:"abc123",copyable:true}],fallback:"SHA abc123"}]){
 const parsed=parseBlock(wire);assert.ok(parsed);
 const legacy=wire.type==="code"?{type:"code",code:"abc123",fallback:wire.fallback}:{type:"card",title:"Example",fields:[{label:"SHA",value:"abc123"}],fallback:wire.fallback};
 const old=parseBlock(legacy);assert.ok(old);
 if(parsed.type==="code"&&old.type==="code")assert.equal(parsed.code,old.code);
 if(parsed.type==="card"&&old.type==="card")assert.equal(parsed.fields[0].value,old.fields[0].value);
 assert.deepEqual(parseBlock({...wire,v:2}),{type:"fallback",text:wire.fallback});
 }
});
