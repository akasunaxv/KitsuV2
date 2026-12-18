const test=require("node:test");
const assert=require("node:assert/strict");
const {switchEngine,pollCollection}=require("../src/coach-refresh.cjs");

test("Coach restores the working version once when the new process fails",async()=>{
 const calls=[];
 const launch=async f=>{calls.push(f);if(f==="new")throw Error("bad engine");return "working"};
 assert.deepEqual(await switchEngine("new","old",launch),{child:"working",files:"old",restored:true});
 assert.deepEqual(calls,["new","old"]);
 await assert.rejects(switchEngine("new",null,launch),/bad engine/);
 await assert.rejects(switchEngine("new","old",async()=>{throw Error("unavailable")}),/unavailable/);
 assert.equal((await switchEngine("ok","old",launch)).restored,false);
});
test("Coach sends a complete save once, never an empty or malformed collection",async()=>{
 const sends=[];
 let save={owned:{},lv:{}};
 const args={file:"save",stamp:"old",send:(...v)=>sends.push(v),
 fs:{stat:async()=>({mtimeMs:5,size:12}),readFile:async()=>JSON.stringify(save)}};
 assert.equal(await pollCollection(args),"old");
 save={owned:[1],lv:{}};
 assert.equal(await pollCollection(args),"old");
 save={owned:{1:1},lv:{}};
 args.stamp=await pollCollection(args);
 assert.equal(await pollCollection(args),"5:12");
 assert.deepEqual(sends,[["collection",save]]);
});
