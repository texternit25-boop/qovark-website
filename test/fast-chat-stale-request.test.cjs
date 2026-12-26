// Regression test: a Fast Chat request that was started in one chat/account must not
// send, stream, show errors or hide the progress indicator after the user has moved on.
// Runs getAIResponse() from qovark-workspace.html in a sandbox with a mocked network.
// Run with: node --test test/fast-chat-stale-request.test.cjs
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const { test } = require("node:test");
const html = fs.readFileSync(path.join(__dirname, "..", "qovark-workspace.html"), "utf8");


test("late Fast Chat authentication, network failures and deltas cannot affect a newer chat",async()=>{
 const start=html.indexOf("  async function getAIResponse("),end=html.indexOf("    function showConnectionError()",start);
 assert.ok(start>=0&&end>start);
 for(const phase of ["auth","failure","delta","busy","normal"]){
  let release,entered,hidden=0,posts=0,output="";
  const waiting=new Promise(r=>entered=r),pause=new Promise(r=>release=r);
  const ctx=vm.createContext({qovarkIsOnline:()=>true,window:{QovarkFeedback:require("../workspace-feedback")},qovarkBetaUsage:null,auth:{currentUser:{uid:"A",async getIdToken(){if(phase==="auth"){entered();await pause}return "mock"}}},
   activeFastChatId:"first",activeFastChatRequestToken:0,showHUD(){},hideHUD(){hidden++},AbortController,TextDecoder,setTimeout,clearTimeout,
   aiPersonality:"test",currentLanguage:"en",FAST_CHAT_STREAM_URL:"offline",FAST_CHAT_API_URL:"offline-static",
   clearQovarkNewChatPending(){},chatContainer:{classList:{add(){}}},
   async fetch(){
    posts++;
    if(phase==="failure"){entered();await pause;throw Error("old error")}
    if(phase==="busy")return {ok:false,status:503,async json(){entered();await pause;return {code:"PROVIDER_BUSY"}}};
    return {ok:true,headers:{get:()=>"text/event-stream"},body:{getReader:()=>({async cancel(){},async read(){
     entered();await pause;
     return {done:true,value:new TextEncoder().encode('event: delta\ndata: {"content":"hello"}\n\nevent: done\ndata: {"response":"hello","historyPersisted":true}\n\n')};
    }})}};
   }});
  vm.runInContext(html.slice(start,end),ctx);
  const answer=ctx.getAIResponse("hello",null,"fixture",v=>output+=v,null,true);
  await waiting;
  if(phase!=="normal"){ctx.activeFastChatId="second";ctx.activeFastChatRequestToken++;ctx.lastAIError="new chat error"}
  release();
  if(phase==="normal"){assert.equal(await answer,"hello");assert.equal(output,"hello");continue}
  assert.equal(await answer,null);assert.equal(posts,phase==="auth"?0:1);assert.equal(output,"");
  assert.equal(hidden,0);assert.equal(ctx.lastAIError,"new chat error");
 }
});

test("locked client is refused before a model request is started",async()=>{
 const start=html.indexOf("  async function getAIResponse("),end=html.indexOf("    function showConnectionError()",start);let posts=0,opened=0;
 const ctx=vm.createContext({auth:{currentUser:{uid:"A"}},activeFastChatRequestToken:0,qovarkBetaUsage:{isMetered:()=>false,blocked:k=>k==="chat",reason:()=>"Private beta is not open",open(){opened++}},shouldStreamFastChat:()=>false,showHUD(){},hideHUD(){},async fetch(){posts++}});
 vm.runInContext(html.slice(start,end),ctx);
 assert.equal(await ctx.getAIResponse("hello",null,"fixture",null,null,false),null);assert.equal(posts,0);assert.equal(opened,1);assert.equal(ctx.lastAIError.code,"BETA_PROCESSING_NOT_ENABLED");
});
