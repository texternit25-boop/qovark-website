"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");
const candidates=[process.env.QOVARK_BRIEF_HTML,path.join(__dirname,"../qovark-workspace.html"),path.join(__dirname,"../app/src/main/assets/index.html")].filter(Boolean);
const html=fs.readFileSync(candidates.find(p=>fs.existsSync(p)),"utf8");
const start=html.indexOf("  // Shared, deterministic task-brief policy.");
const end=html.indexOf("  function createQovarkAIPrinciple(",start);
assert.ok(start>=0&&end>start);
const code=html.slice(start,end);

function harness(){
  class Element{
    constructor(){this.children=[];this.hidden=false;this.value="";this.textContent="";this.classList={contains:()=>false};this.listeners={};} replaceChildren(...v){this.children=v;}
    append(...v){this.children.push(...v);}
    appendChild(v){this.append(v);return v;}
    querySelector(selector){return this.children.find(v=>v.className===selector.slice(1))||this.selectors?.[selector]||null;}
    addEventListener(event,cb){this.listeners[event]=cb;}
    click(){this.listeners.click?.();this.onclick?.();}
    dispatchEvent(){}
  }
  const ids=Object.fromEntries(["dwPromptInput","secureDeepReportToggle","qovarkTaskBrief","selectedCategoryLabel","selectedCategoryIcon","reportFormatModal"].map(id=>[id,new Element()]));
  ids.qovarkTaskBrief.selectors=Object.fromEntries(["[data-brief-category]","[data-brief-review]","[data-brief-guidance]","[data-brief-context]","[data-brief-context-list]"].map(s=>[s,new Element()]));
  const ctx=vm.createContext({
    auth:{currentUser:{uid:"A"}},activeFastChatId:"chat-A",
    document:{getElementById:id=>ids[id],createElement:()=>new Element()},
    selectedFilesForDeepWork:[],selectedFileForDeepWork:null,selectedTaskCategory:null,pendingModalTaskCategory:null,selectedReportOutputFormat:null,pendingDeepAnalysisSubmit:false,deepValidationAttempted:false,isSelectingFilesForDeepWork:false,isDeepModeActive:false,deepAnalysisSubmissionGeneration:1,qovarkDeepAnalysisSubmitting:false,
    taskCategoriesList:["Code & Tech","Research & Docs","Business Plans","Data Synthesis"].map(id=>({id,label:id,icon:"fa-test"})),
    requireSignedIn:()=>!!ctx.auth.currentUser,showToast:()=>{},updateNavLockState:()=>{},validateDeepAnalysisForm:()=>{},
    createQovarkClientRequestId:()=>"unique",Event:class{},
    switchTab:(i,opts)=>{ctx.pending=opts.onDeepAnalysisEntry;assert.equal(i,2);}
  });
  const api=vm.runInContext(code+`({suggest:suggestQovarkTaskCategory,recommend:shouldRecommendDeepAnalysis,add:addFastChatDeepAnalysisHandoff,clear:clearQovarkBrief,render:renderQovarkBrief,remember:qovarkRememberHandoff,restore:qovarkRestoreHandoff,earlier:qovarkEarlierInstructions})`,ctx);
  const card=(prompt,file=null)=>{let root=new Element();api.add(root,file,prompt,"A","chat-A");return root.children[0];};
  return {...api,ctx,ids,card,enter(){const cb=ctx.pending;ctx.pending=null;return cb();}};
}

test("normal chats stay normal; unambiguous category recommendations are advisory",()=>{
 const h=harness();assert.equal(h.recommend("hello"),false);assert.equal(h.recommend("Prepare a research report"),true);
 assert.equal(h.recommend("hello",{}),true);assert.equal(h.suggest("review business proposal"),"Business Plans");
 assert.equal(h.suggest("research software architecture"),null);
});
test("PIN-gated entry preserves exact prompt and raw file, without auto-selecting category or submitting",()=>{
 const h=harness(),file={name:"test.csv",size:3,type:"text/csv"},card=h.card("Compare sales records",file);
 card.children[1].click();assert.equal(h.ids.dwPromptInput.value,"");assert.equal(h.ctx.selectedFilesForDeepWork.length,0);
 assert.equal(h.enter(),true);assert.equal(h.ids.dwPromptInput.value,"Compare sales records");assert.equal(h.ctx.selectedFilesForDeepWork[0].rawFile,file);
 assert.equal(h.ctx.selectedTaskCategory,null);assert.equal(h.ctx.pendingDeepAnalysisSubmit,false);
 const hint=h.ids.qovarkTaskBrief.selectors["[data-brief-category]"];hint.click();assert.equal(h.ctx.selectedTaskCategory.id,"Data Synthesis");
});
test("review guidance is optional, editable and not duplicated",()=>{
 const h=harness(),card=h.card("Prepare a business proposal");card.children[1].click();h.enter();
 const review=h.ids.qovarkTaskBrief.selectors["[data-brief-review]"];
 assert.equal(h.ids.dwPromptInput.value,"Prepare a business proposal");review.click();review.click();
 assert.equal(h.ids.dwPromptInput.value,"Prepare a business proposal\n\nIdentify assumptions, risks, and actionable recommendations.");
});
test("existing draft requires deliberate replacement, cancel preserves it and secure option remains",()=>{
 const h=harness(),card=h.card("Prepare a research report");
 h.ids.dwPromptInput.value="Unfinished user work";h.ids.secureDeepReportToggle.checked=true;
 card.children[1].click();assert.equal(card.children[1].textContent,"Replace draft");assert.equal(h.ctx.pending,undefined);
 card.children[2].click();assert.equal(h.ids.dwPromptInput.value,"Unfinished user work");
 card.children[1].click();card.children[1].click();assert.equal(h.ids.dwPromptInput.value,"Unfinished user work");h.enter();
 assert.equal(h.ids.dwPromptInput.value,"Prepare a research report");assert.equal(h.ids.secureDeepReportToggle.checked,true);
});
test("stale security continuations and account or chat switches cannot transfer data",()=>{
 for(const change of [h=>h.ctx.auth.currentUser={uid:"B"},h=>h.ctx.activeFastChatId="new",h=>h.ctx.deepAnalysisSubmissionGeneration++,h=>h.ids.dwPromptInput.value="new edit"]){
   const h=harness(),card=h.card("Prepare a research report");card.children[1].click();change(h);
   assert.equal(h.enter(),false);assert.notEqual(h.ids.dwPromptInput.value,"Prepare a research report");
 }
});
test("reopening the same brief retains edits; account reset hides guidance",()=>{
 const h=harness(),card=h.card("Prepare a research report");
 card.children[1].click();h.enter();h.ids.dwPromptInput.value="My improved objective";
 card.children[1].click();h.enter();assert.equal(h.ids.dwPromptInput.value,"My improved objective");
 h.clear();assert.equal(h.ids.qovarkTaskBrief.hidden,true);
});
test("production adapter retains PIN and submit gates",()=>{
 assert.match(html,/onSuccess: \(\) => switchTab\(index, \{ \.\.\.options, pinAuthorized: true \}\)/);
 const nav=html.slice(html.indexOf("  function switchTab(index, options = {})"),html.indexOf("    currentTabIndex = index;",html.indexOf("  function switchTab(index, options = {})")));
 assert.ok(nav.indexOf("requestPinAccess(")<nav.indexOf("options.onDeepAnalysisEntry()"));
 assert.match(html,/function resetDeepAnalysisDraft\(\) \{\s*clearQovarkBrief\(\)/);
 assert.match(html,/const isValid = hasCategory && hasFile && hasPrompt/);
 assert.match(html,/addFastChatDeepAnalysisHandoff\(latestAnswerNode, handoffFile, message, sendingUid, sendingChatId, saved\)/);
});

function submissionHarness(send) {
  const h=harness(), noop=()=>{};
  const read=(a,b)=>{
    const x=html.indexOf(a), y=html.indexOf(b,x);
    assert.ok(x>=0 && y>x, a);
    return html.slice(x,y);
  };
  h.ids.reportFormatModal.classList.remove=noop;
  h.ctx.document.querySelectorAll=()=>[];
  Object.assign(h.ctx,{
    File,FormData,currentFolderId:null,myPagesData:[],texterSecurityScopes:{},
    loadQovarkExportCapabilities:async()=>({}),
    qovarkBuildFormatPolicy:()=>({policy:{txt:{allowed:true}},intent:{}}),
    formatRelativeTime:()=>"",showHUD:noop,hideHUD:noop,showToast:msg=>h.lastToast=msg,
    pxxlRequest:send,renderDeepWorkFileZone:noop,loadPxxlWorkspace:async()=>{},loadPxxlAlerts:async()=>{},
    showReportReader:page=>h.open=page,openReportReader:page=>h.protected=page,
    upsertStoredDeepAnalysisJob:noop,updateDeepAnalysisProgressCard:noop,
    connectDeepAnalysisProgress:async()=>{},syncAndroidDeepAnalysisProgress:noop
  });
  h.submit=vm.runInContext(
    read("  const qovarkSourceSaves", "  function renderDeepWorkFileZone()")+
    read("  function syncDeepWorkFileSelection()", "\n  }\n")+"\n  }\n"+
    read("  function mapPxxlPage(page)", "\n  }\n")+"\n  }\n"+
    read("  function qovarkReportDraftRestricted(page)", "  function qovarkIsPendingReport")+
    read("  async function actuallySubmitDeepAnalysis()", '  document.addEventListener("click", async function pxxlDeepSubmitCapture')+
    "actuallySubmitDeepAnalysis", h.ctx);
  h.save=vm.runInContext("qovarkSaveSelectedSource", h.ctx);
  h.prepare=(prompt,file)=>{
    assert.ok(h.recommend(prompt,file));
    h.card(prompt,file).children[1].click();
    assert.equal(h.enter(),true);
    assert.equal(h.ctx.selectedTaskCategory,null);
    h.ctx.selectedTaskCategory=h.ctx.taskCategoriesList.at(-1);
    h.ctx.selectedReportOutputFormat="txt";
  };
  return h;
}
module.exports={submissionHarness};

test("explicit approval submits once and opens only the accepted reader",async()=>{
  const calls=[];
  const h=submissionHarness(async(route,{body})=>{
    calls.push(route);
    assert.equal(body.get("instructions"),"Compare sales records");
    assert.equal(await body.get("file").text(),"a,b");
    return {success:true,documentId:"doc",jobId:"job",page:{id:"doc",status:"queued"}};
  });
  h.prepare("Compare sales records",new File(["a,b"],"data.csv"));
  assert.equal(calls.length,0);
  await Promise.all([h.submit(),h.submit()]);
  assert.deepEqual(calls,["/api/intellix/submit"]);
  assert.equal(h.open?.id,"doc",h.lastToast);
  assert.equal(h.open.content,"");
});
test("account change during preflight never sends the old prompt",async()=>{
  let calls=0;
  const h=submissionHarness(async()=>{calls++});
  h.prepare("Compare sales records",new File(["a,b"],"data.csv"));
  const pending=h.submit();
  h.ctx.auth.currentUser={uid:"B"};
  h.ctx.deepAnalysisSubmissionGeneration++;
  await pending;
  assert.equal(calls,0);
  assert.equal(h.open,undefined);
});
test("empty workspace, missing category and incomplete receipts never open a reader",async()=>{
  let calls=0;
  const h=submissionHarness(async()=>{calls++;return {success:true}});
  h.prepare("Compare sales records",new File(["a,b"],"data.csv"));
  h.ctx.selectedTaskCategory=null;
  await h.submit();
  h.ctx.selectedTaskCategory=h.ctx.taskCategoriesList.at(-1);
  const original=h.ctx.selectedFilesForDeepWork;
  h.ctx.selectedFilesForDeepWork=[];
  await h.submit();
  assert.equal(calls,0);
  h.ctx.selectedFilesForDeepWork=original;
  await h.submit();
  assert.equal(calls,1);
  assert.equal(h.open,undefined);
  assert.equal(h.ids.dwPromptInput.value,"Compare sales records");
});
test("a protected receipt uses the existing gated reader",async()=>{
  const h=submissionHarness(async()=>({success:true,documentId:"doc",jobId:"job",page:{id:"doc",secured:true}}));
  h.prepare("Compare sales records",new File(["a,b"],"data.csv"));
  await h.submit();
  assert.equal(h.open,undefined);
  assert.equal(h.protected?.id,"doc",h.lastToast);
});
test("history refresh restores an attachment handoff and keeps edited brief",()=>{
  const h=harness(), raw={name:"data.csv",size:3,type:"text/csv"};
  h.ctx.chatHistory=[{id:"earlier",sender:"user",text:"Focus on yearly totals"},{id:"current",sender:"user",text:"Compare sales records [file attached: data.csv]"}];
  h.remember("A","chat-A","answer",raw,"Compare sales records",h.earlier(h.ctx.chatHistory,1));
  function restored(){const root=h.ctx.document.createElement("div");h.restore(root,1,"answer");return root.children[0]}
  const first=restored();first.children[1].click();h.enter();
  assert.equal(h.ctx.selectedFilesForDeepWork[0].rawFile,raw);
  const list=h.ids.qovarkTaskBrief.selectors["[data-brief-context-list]"];
  assert.equal(list.children.length,1);
  assert.equal(h.ids.dwPromptInput.value,"Compare sales records");
  list.children[0].click();
  assert.equal(h.ids.dwPromptInput.value,"Compare sales records\n\nEarlier instruction: Focus on yearly totals");
  const second=restored();second.children[1].click();h.enter();
  assert.match(h.ids.dwPromptInput.value,/yearly totals/);
  assert.equal(h.ctx.selectedFilesForDeepWork[0].rawFile,raw);
});
test("historical attachment is explicitly requested again if original bytes are unavailable",()=>{
  const h=harness();
  h.ctx.chatHistory=[{id:"user-1",sender:"user",text:"Compare sales records [file attached: data.csv]"}];
  const root=h.ctx.document.createElement("div");
  h.restore(root,0,"unknown-answer");
  assert.match(root.children[0].children[0].textContent,/Reattach/);
  root.children[0].children[1].click();h.enter();
  assert.equal(h.ids.dwPromptInput.value,"Compare sales records");
  assert.equal(h.ctx.selectedFilesForDeepWork.length,0);
});
test("saved source receipt replaces raw bytes and submit sends only the saved id",async()=>{
  const calls=[];
  const h=submissionHarness(async(route,{body})=>{
    calls.push(route);
    if(route==="/api/files/upload"){
      assert.equal(await body.get("files").text(),"a,b");
      return {success:true,files:[{id:"stored-id",title:"data.csv",status:"stored"}]};
    }
    assert.equal(body.has("file"),false);
    assert.equal(body.get("fileIds"),'["stored-id"]');
    return {success:true,documentId:"doc",jobId:"job",page:{id:"doc",status:"queued"}};
  });
  h.prepare("Compare sales records",new File(["a,b"],"data.csv"));
  const item=h.ctx.selectedFilesForDeepWork[0];
  await Promise.all([h.save(item),h.save(item)]);
  assert.equal(h.ctx.selectedFilesForDeepWork[0].id,"stored-id");
  assert.equal(h.ctx.selectedFilesForDeepWork[0].rawFile,undefined);
  await h.submit();
  assert.deepEqual(calls,["/api/files/upload","/api/intellix/submit"]);
  assert.equal(h.open.id,"doc");
});
test("failed source save retains bytes, and account change ignores a late receipt",async()=>{
  let finish;
  const h=submissionHarness(async()=>new Promise(resolve=>finish=resolve));
  h.prepare("Compare sales records",new File(["a,b"],"data.csv"));
  const raw=h.ctx.selectedFilesForDeepWork[0];
  const first=h.save(raw);
  await h.submit();
  assert.match(h.lastToast,/finish saving/);
  finish({success:true,files:[]});await first;
  assert.equal(h.ctx.selectedFilesForDeepWork[0],raw);
  const second=h.save(raw);
  h.ctx.auth.currentUser={uid:"B"};h.ctx.deepAnalysisSubmissionGeneration++;
  h.ctx.selectedFilesForDeepWork=[];
  finish({success:true,files:[{id:"stored-id",status:"stored"}]});await second;
  assert.equal(h.ctx.selectedFilesForDeepWork.length,0);
});
test("changed files, category, format or security toggle during preflight require reconfirmation", async()=>{
  for(const change of [
    h=>h.ctx.selectedTaskCategory=h.ctx.taskCategoriesList[0],
    h=>h.ctx.selectedReportOutputFormat="pdf",
    h=>h.ids.secureDeepReportToggle.checked=true,
    h=>h.ctx.selectedFilesForDeepWork=[{id:"other",type:"file",name:"other.csv"}]
  ]){
    let calls=0;const h=submissionHarness(async()=>{calls++});
    h.prepare("Compare sales records",new File(["a,b"],"data.csv"));
    const pending=h.submit();change(h);await pending;
    assert.equal(calls,0);
    assert.equal(h.open,undefined);
  }
});
test("PIN retry still requires the confirmed draft and folder",async()=>{
  let calls=0, retry;
  const h=submissionHarness(async()=>{calls++;throw Object.assign(Error("PIN required"),{code:"PIN_REQUIRED"})});
  h.ctx.openSecurityPinModal=(code,options)=>{retry=options.onSuccess};
  h.prepare("Compare sales records",new File(["a,b"],"data.csv"));
  await h.submit();
  assert.equal(calls,1);
  h.ids.dwPromptInput.value="Changed instructions";
  await retry();
  assert.equal(calls,1);
  assert.match(h.lastToast,/task changed/i);
});


const draftId="11111111-1111-4111-8111-111111111111", sourceId="22222222-2222-4222-8222-222222222222";
const draftPath="/api/intellix/task-draft";
function durableHarness(handler) {
 const h=submissionHarness(handler);
 h.ctx.myFilesData=[{id:sourceId,type:"file",name:"data.csv"}];
 const extra=["qovarkSavedTask","qovarkSavedTaskStatus","qovarkSaveTaskBtn","qovarkResumeTaskBtn","qovarkDiscardTaskBtn"];
 for(const id of extra)h.ids[id]=h.ctx.document.createElement("div");
 h.enable=vm.runInContext("qovarkCheckDraftCapability",h.ctx);
 h.action=vm.runInContext("qovarkSavedTaskAction",h.ctx);
 h.reset=vm.runInContext("qovarkResetSavedTask",h.ctx);
 h.prepare("Compare sales records",new File(["a,b"],"data.csv"));
 h.ctx.selectedFilesForDeepWork=[h.ctx.myFilesData[0]];
 return h;
}
test("explicit draft save rejects unsaved attachments, then saves only stable source IDs",async()=>{
 let row=null;const calls=[];
 const h=durableHarness(async(route,opts)=>{
  calls.push([route,opts?.method]);if(route.endsWith("/capability"))return {enabled:true,schemaVersion:1};
  if(opts?.method==="PUT"){
   const body=JSON.parse(opts.body);assert.equal(body.id,null);
   assert.deepEqual(body.payload.sourceIds,[sourceId]);assert.equal(body.payload.instructions,"Compare sales records");
   assert.deepEqual(Object.keys(body.payload).sort(),["category","instructions","outputFormat","schemaVersion","secureDocument","sourceIds"]);
   return {draft:row={id:draftId,revision:1,status:"active",payload:body.payload}};
  }
  return {draft:row};
 });
 await h.enable();
 h.ctx.selectedFilesForDeepWork=[{id:"temporary",type:"file",name:"local",rawFile:new File(["x"],"local.txt")}];
 await h.action("save");assert.match(h.ids.qovarkSavedTaskStatus.textContent,/Save temporary attachments/);
 assert.equal(calls.some(c=>c[1]==="PUT"),false);
 h.ctx.selectedFilesForDeepWork=[h.ctx.myFilesData[0]];await h.action("save");
 assert.equal(row.id,draftId);assert.match(h.ids.qovarkSavedTaskStatus.textContent,/Draft saved/);
});
test("resume requires explicit replacement and identifies unavailable sources",async()=>{
 const row={id:draftId,revision:1,status:"active",payload:{schemaVersion:1,instructions:"Remote objective",category:"Research & Docs",outputFormat:"txt",sourceIds:[sourceId],secureDocument:true}};
 const h=durableHarness(async route=>route.endsWith("/capability")?{enabled:true,schemaVersion:1}:{draft:row});
 await h.enable();h.ctx.myFilesData=[];
 await h.action("resume");assert.equal(h.ids.dwPromptInput.value,"Compare sales records");
 assert.match(h.ids.qovarkSavedTaskStatus.textContent,/Tap Resume/);
 await h.action("resume");assert.equal(h.ids.dwPromptInput.value,"Remote objective");
 assert.equal(h.ctx.selectedFilesForDeepWork[0].missingSavedSource,true);
 assert.equal(h.ids.secureDeepReportToggle.checked,true);
 await h.submit();assert.match(h.lastToast,/Choose at least one file/);
});
test("lost submit acknowledgement retries exact saved revision without legacy POST",async()=>{
 let row=null,submitCalls=0;const requests=[];
 const h=durableHarness(async(route,opts)=>{
  if(route.endsWith("/capability"))return {enabled:true,schemaVersion:1};
  if(route===draftPath&&opts?.method==="PUT"){
   const {payload}=JSON.parse(opts.body);return {draft:row={id:draftId,revision:row?2:1,status:"active",payload}};
  }
  if(route===draftPath)return {draft:row};
  if(route===draftPath+"/submit"){
   requests.push(JSON.parse(opts.body));if(++submitCalls===1)throw Error("Connection lost");
   return {success:true,documentId:"doc",jobId:"job",page:{id:"doc",status:"queued"}};
  }
  assert.fail("unexpected legacy submission "+route);
 });
 await h.enable();await h.action("save");await h.submit();assert.match(h.lastToast,/Connection lost/);
 await h.submit();assert.deepEqual(requests,[{id:draftId,revision:2},{id:draftId,revision:2}]);assert.equal(h.open.id,"doc");
});
test("old account's delayed draft fetch cannot replace the new account's task", async()=>{
 let finish;const h=durableHarness(async route=>route.endsWith("/capability")?{enabled:true,schemaVersion:1}:new Promise(resolve=>finish=resolve));
 await h.enable();const pending=h.action("resume");
 h.ctx.auth.currentUser={uid:"B"};h.ctx.deepAnalysisSubmissionGeneration++;h.reset();
 h.ids.dwPromptInput.value="New account";
 finish({draft:{id:draftId,revision:1,status:"active",payload:{schemaVersion:1,instructions:"private old account"}}});
 await pending;assert.equal(h.ids.dwPromptInput.value,"New account");assert.equal(h.ids.qovarkSavedTask.hidden,true);
});

function reviewHarness(send){
  class Element{
    constructor(){this.children=[];this.value="";this.textContent="";this.hidden=false;this.disabled=false;this.dataset={};this.style={};this.classList={contains:x=>x==="active"};this.listeners={}}
    replaceChildren(...a){this.children=a}
    append(...a){this.children.push(...a)}
    addEventListener(n,fn){this.listeners[n]=fn}
    setAttribute(k,v){this[k]=v}
    removeAttribute(k){delete this[k]}
    get options(){return this.children}
  }
  const ids=new Map(),el=id=>{if(!ids.has(id))ids.set(id,new Element());return ids.get(id)},inputs=()=>el("qovarkReviewExtraFiles").children.flatMap(l=>l.children.filter(x=>x.type==="checkbox"));
  const digest="a".repeat(64),page={id:"report-one",review:{schemaVersion:1,state:"needs_review",revision:1,digest,history:[{documentId:"report-one",revision:1,available:true}]}};
  let opened;const ctx=vm.createContext({auth:{currentUser:{uid:"A"}},activeReaderPage:page,deepAnalysisSubmissionGeneration:1,
    document:{getElementById:el,createElement:()=>new Element(),querySelectorAll:s=>s.endsWith(":checked")?inputs().filter(x=>x.checked):inputs(),hidden:false},
    window:{crypto:{randomUUID:()=>"22222222-2222-4222-8222-222222222222"}},
    myFilesData:[{id:"file-a",type:"file",status:"stored",name:"Evidence"},{id:"file-b",type:"file",status:"queued",name:"not a file"}],
    myPagesData:[page],pxxlRequest:send,mapPxxlPage:p=>p,openReportReader:p=>opened=p,loadPxxlWorkspace:async()=>{},showToast:()=>{},openSecurityPinModal:()=>{}});
  const a=html.indexOf("  // Report review is opt-in"),b=html.indexOf("  function showReportReader(page) {",a);
  assert.ok(a>=0&&b>a);
  vm.runInContext(html.slice(a,b),ctx);
  const run=code=>vm.runInContext(code,ctx);
  run("qovarkRenderReportReview(activeReaderPage)");
  return {ctx,el,inputs,page,run,opened:()=>opened};
}
test("explicit acceptance unlocks only the reviewed digest; legacy report unaffected",async()=>{
  let calls=0;
  const h=reviewHarness(async(route,opts)=>{calls++;assert.equal(route,"/api/intellix/report-review/report-one/accept");assert.equal(JSON.parse(opts.body).digest,h.page.review.digest);
    return {success:true,review:{...h.page.review,state:"finalized"}}});
  assert.equal(h.el("reportReaderModal").dataset.reviewRequired,"true");assert.equal(calls,0);
  await h.run('qovarkReviewReportAction("accept")');assert.equal(calls,1);
  assert.equal(h.el("reportReaderModal").dataset.reviewRequired,"false");
  assert.equal(h.el("qovarkAcceptReport").hidden,true);
  h.run("qovarkRenderReportReview({id:'legacy'})");assert.equal(h.el("qovarkReportReview").hidden,true);
});
test("correction uses only explicitly selected saved file IDs; unknown outcome retries exact receipt key",async()=>{
 const requests=[];const h=reviewHarness(async(route,opts)=>{
  assert.equal(route,"/api/intellix/report-review/report-one/revise");requests.push(JSON.parse(opts.body));
  if(requests.length===1)throw Error("Connection lost");
  return {success:true,documentId:"new-report",jobId:"new-job",page:{id:"new-report",status:"queued"}};
 });
 h.run("qovarkOpenCorrection(activeReaderPage)");h.el("qovarkReviewNotes").value="Correct conclusion";
 assert.equal(h.inputs().length,1);h.inputs()[0].checked=true;
 await h.run('qovarkReviewReportAction("revise")');assert.match(h.el("qovarkReviewStatus").textContent,/Connection lost/);
 await h.run('qovarkReviewReportAction("revise")');
 assert.deepEqual(requests[0],requests[1]);assert.deepEqual(requests[0].extraIds,["file-a"]);
 assert.equal(h.opened().id,"new-report");assert.equal(h.ctx.myPagesData[1].id,"report-one");
});
test("late review receipt after account switch cannot update a new account",async()=>{
 let finish;const h=reviewHarness(async()=>new Promise(resolve=>finish=resolve));
 const work=h.run('qovarkReviewReportAction("accept")');h.ctx.auth.currentUser={uid:"B"};h.ctx.deepAnalysisSubmissionGeneration++;
 h.run("qovarkReviewPending.clear();qovarkReviewOperation=null");h.ctx.activeReaderPage={id:"another"};
 finish({success:true,review:{...h.page.review,state:"finalized"}});await work;
 assert.equal(h.page.review.state,"needs_review");assert.equal(h.opened(),undefined);
});

const findingFixture={id:"fixture-finding",kind:"uncertain",claim:"Check the amount with pilot@example.org or +255 711 123 456, see https://example.org/private",
 reportLine:3,link:{sourceName:"confidential-name.txt",match:"exact",extraction:"text",extractedLine:2,quote:"The first total was 42 units.",excerpt:"Do not send this neighboring sentence. The first total was 42 units.",snippetEligible:true}};
const evidenceResponse=(over={})=>({schemaVersion:1,documentId:"report-one",revision:1,digest:"a".repeat(64),findings:[findingFixture],sourcesWithText:1,sourceCount:1,...over});
test("explicit evidence lookup, safe rendering, focused correction and opt-in preview",async()=>{
 const calls=[],h=reviewHarness(async route=>{calls.push(route);return evidenceResponse()});
 h.ctx.pendingExpertRequest=null;h.ctx.openExpertCategoryPicker=()=>{h.ctx.pendingExpertRequest={}};
 assert.equal(calls.length,0);await h.run("qovarkInspectEvidence()");
 assert.match(calls[0],/report-one\/evidence\?digest=/);
 const card=h.el("qovarkEvidence").children[1],actions=card.children[3];
 assert.equal(card.children[1].textContent,findingFixture.claim);
 assert.match(card.children[2].children[0].textContent,/Extracted line 2/);
 h.el("qovarkReportCorrection").hidden=false;h.el("qovarkReviewNotes").value="Existing notes";
 actions.children[0].listeners.click();actions.children[0].listeners.click();
 assert.match(h.el("qovarkReviewNotes").value,/Existing notes/);
 assert.equal(h.el("qovarkReviewNotes").value.split("Recheck this report").length,2);
 actions.children[1].listeners.click();const preview=card.children[4];assert.equal(preview.hidden,false);
 const excerpt=preview.children[1].value;
 assert.match(excerpt,/The first total was 42 units/);
 assert.doesNotMatch(excerpt,/neighboring|confidential-name|pilot@|example\.org|711 123 456/);
 assert.equal(h.ctx.pendingExpertRequest,null);preview.children[2].listeners.click();
 assert.equal(h.ctx.pendingExpertRequest.snippet.text,excerpt);assert.equal(calls.length,1);
 assert.equal(h.ctx.pendingExpertRequest.snippet.findingId,findingFixture.id);
});
test("wrong version, late response and absent source cannot create a verified claim or expert request",async()=>{
 const wrong=reviewHarness(async()=>evidenceResponse({revision:2}));await wrong.run("qovarkInspectEvidence()");
 assert.match(wrong.el("qovarkEvidence").textContent,/different version/);
 let finish;const h=reviewHarness(()=>new Promise(resolve=>finish=resolve));
 const pending=h.run("qovarkInspectEvidence()");h.ctx.auth.currentUser={uid:"B"};h.run("qovarkClearEvidence()");
 finish(evidenceResponse());await pending;assert.equal(h.el("qovarkEvidence").children.length,0);
 for(const x of [{kind:"missing_context"},{kind:"finding"},{link:{match:"none"}},{link:{...findingFixture.link,snippetEligible:false}}]){
  h.ctx.f={...findingFixture,...x};assert.equal(h.run("qovarkSnippetText(f)"),null);
 }
});
test("private review requires active account, exact revision, redaction and consent before existing encryption",async()=>{
 const h=reviewHarness(async()=>evidenceResponse());
 const part=(a,b)=>{const start=html.indexOf(a),end=html.indexOf(b,start);assert.ok(start>=0&&end>start);return html.slice(start,end)};
 const crypto=require("node:crypto").webcrypto;
 Object.assign(h.ctx,{crypto,TextEncoder,File,btoa,atob,bookingNotesInput:h.el("bookingNotesInput"),blindServiceFileInput:h.el("serviceBlindFileInput"),validateServiceBookingForm:()=>{},fixture:findingFixture});
 h.ctx.document.querySelector=()=>null;
 vm.runInContext(part("  // A finding uses the existing booking","  function validateServiceBookingForm()")+
   part("  function blindBytesToBase64(","  async function deriveBlindBackupKey(")+
   part("  async function encryptBlindSubmission(","  function openBlindReportUnlock("),h.ctx);
 h.run('qovarkConfigureSnippet({owner:auth.currentUser,generation:1,pageId:"report-one",digest:activeReaderPage.review.digest,revision:1,findingId:fixture.id,text:qovarkSnippetText(fixture)})');
 assert.equal(h.el("serviceBlindFileInput").disabled,true);assert.equal(h.el("qovarkBookingConsent").checked,false);
 assert.throws(()=>h.run('qovarkSnippetFile(qovarkBookingSnippet,"Check these figures",false)'),/consent/);
 assert.throws(()=>h.run('qovarkSnippetFile(qovarkBookingSnippet,"Contact alice@example.org",true)'),/consent/);
 await h.run("qovarkCheckSnippetVersion(qovarkBookingSnippet)");
 const file=h.run('qovarkSnippetFile(qovarkBookingSnippet,"Check these figures",true)');
 assert.equal(file.name,"Review excerpt.txt");assert.equal(file.type,"text/plain");
 const text=await file.text();assert.doesNotMatch(text,/neighboring|pilot@|confidential-name|report-one/);
 const keys=await crypto.subtle.generateKey({name:"RSA-OAEP",modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},true,["encrypt","decrypt"]);
 h.ctx.file=file;h.ctx.publicKeyJwk=await crypto.subtle.exportKey("jwk",keys.publicKey);
 const envelope=await h.run('encryptBlindSubmission(file,"Check these figures",{publicKeyJwk},publicKeyJwk)');
 const raw=await crypto.subtle.decrypt({name:"RSA-OAEP"},keys.privateKey,Buffer.from(envelope.wrappedContentKey,"base64"));
 const key=await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["decrypt"]);
 const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:Buffer.from(envelope.fileIv,"base64")},key,envelope.fileCipher);
 assert.equal(Buffer.from(plain).toString(),text);
 const details=JSON.parse(Buffer.from(await crypto.subtle.decrypt({name:"AES-GCM",iv:Buffer.from(envelope.detailsIv,"base64")},key,Buffer.from(envelope.detailsCiphertext,"base64"))).toString());
 assert.equal(details.fileName,file.name);assert.equal(details.instructions,"Check these figures");
 h.ctx.pxxlRequest=async()=>evidenceResponse({revision:2});
 await assert.rejects(h.run("qovarkCheckSnippetVersion(qovarkBookingSnippet)"),/Report changed/);
 h.ctx.auth.currentUser={uid:"B"};assert.throws(()=>h.run('qovarkSnippetFile(qovarkBookingSnippet,"Check these figures",true)'),/consent/);
});

test("actual booking handler dispatches only approved encrypted text and cancels changed submissions",async()=>{
 const h=reviewHarness(async()=>evidenceResponse());
 const part=(a,b)=>{const start=html.indexOf(a),end=html.indexOf(b,start);assert.ok(start>=0&&end>start);return html.slice(start,end)};
 const crypto=require("node:crypto").webcrypto;
 const keys=await crypto.subtle.generateKey({name:"RSA-OAEP",modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},true,["encrypt","decrypt"]);
 const publicKeyJwk=await crypto.subtle.exportKey("jwk",keys.publicKey);
 const posts=[],receipts=[],messages=[],consent=h.el("qovarkBookingConsent"),time=h.el("blindRequestedTurnaround");
 let change=()=>{},routes=0;
 Object.assign(h.ctx,{crypto,window:{crypto},TextEncoder,File,Blob,FormData,URLSearchParams,btoa,atob,
   bookingNotesInput:h.el("bookingNotesInput"),blindServiceFileInput:h.el("serviceBlindFileInput"),
   blindDeliveryPassphrase:h.el("passphrase"),validateServiceBookingForm:()=>{},fixture:findingFixture,
   PXXL_BASE:"https://example.invalid",showToast:s=>messages.push(s),
   createBlindUserIdentity:async()=>{change();return {publicKeyJwk,backup:"dummy"}},
   fetch:async(url,opts)=>{
     if(url==="https://example.invalid/api/blind-services/routing-key?category=Education"){
       routes++;return {ok:true,json:async()=>({publicKeyJwk,routingTicket:"dummy"})};
     }
     if(url==="https://example.invalid/api/blind-services/submit"&&opts.method==="POST"){
       posts.push(opts.body);return {ok:true,json:async()=>({caseRef:"case-1",receiptToken:"dummy"})};
     }
     throw Error("Unexpected endpoint");
   },
   saveLocalBlindCaseKey:()=>true,getLocalBlindReceipts:()=>receipts,saveLocalBlindReceipts:()=>true,
   restoreBookingRequestForm:()=>{},refreshBlindReceipts:async()=>{}});
 h.ctx.document.querySelector=()=>null;h.el("serviceRequestSentModal").classList.add=()=>{};
 vm.runInContext(part("  // A finding uses the existing booking","  function validateServiceBookingForm()")+
   part("  function blindBytesToBase64(","  async function deriveBlindBackupKey(")+
   part("  async function encryptBlindSubmission(","  function openBlindReportUnlock(")+
   part("  document.getElementById('confirmBookingBtn')?.addEventListener('click', async () => {","  document.getElementById('downloadBlindRecoveryBundleBtn')?.addEventListener("),h.ctx);
 h.run('qovarkConfigureSnippet({owner:auth.currentUser,generation:1,pageId:"report-one",digest:activeReaderPage.review.digest,revision:1,findingId:fixture.id,text:qovarkSnippetText(fixture)})');
 const expected=h.run("qovarkBookingSnippet.text");
 h.el("serviceBlindFileInput").files=[new File(["DO NOT TRANSMIT"],"private-original.pdf")];
 h.el("passphrase").value="temporary-test-secret";h.el("blindRequestCategory").value="Education";time.value="72";
 const submit=h.el("confirmBookingBtn").listeners.click;
 await submit();assert.equal(routes,0);assert.equal(posts.length,0);
 consent.checked=true;change=()=>{consent.checked=false};await submit();assert.equal(posts.length,0);
 consent.checked=true;change=()=>{time.value="24"};await submit();assert.equal(posts.length,0);
 change=()=>{h.el("passphrase").value="changed-test-secret"};await submit();assert.equal(posts.length,0);
 change=()=>{};await Promise.all([submit(),submit()]);
 assert.equal(posts.length,1,messages.join("; "));assert.equal(routes,4);
 const form=posts[0];assert.deepEqual([...form.keys()].sort(),["encrypted_file","category","routingTicket","requestedTurnaroundHours","fileIv","detailsCiphertext","detailsIv","wrappedContentKey","userPublicKeyJwk"].sort());
 assert.equal(form.get("encrypted_file").name,"encrypted-case.bin");
 const raw=await crypto.subtle.decrypt({name:"RSA-OAEP"},keys.privateKey,Buffer.from(form.get("wrappedContentKey"),"base64"));
 const key=await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["decrypt"]);
 const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:Buffer.from(form.get("fileIv"),"base64")},key,await form.get("encrypted_file").arrayBuffer());
 assert.equal(Buffer.from(plain).toString(),expected);
 assert.equal(receipts.length,1);assert.equal(receipts[0].reviewRef.findingId,findingFixture.id);
 assert.equal(receipts[0].reviewRef.documentId,"report-one");
 assert.equal(messages.length,4,messages.join("; "));
});

test("workspace module can open and dismiss the boot script's attachment sheets on mobile and desktop",()=>{
 const part=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert.ok(i>=0&&j>i);return html.slice(i,j)};
 for(const desktop of [false,true]){
  const nodes={},$=id=>nodes[id]??={style:{},classList:{add(){},remove(){}},setAttribute(k,v){this[k]=v},addEventListener(k,f){this[k]=f}};
  const ctx=vm.createContext({window:{matchMedia:()=>({matches:desktop})},document:{getElementById:$},requestAnimationFrame:f=>f()});
  vm.runInContext("(()=>{const $=document.getElementById;"+part("  function closeSheet(sheetId, overlayId)","  // Desktop dialogs close with Escape;")+"})();",ctx);
  const start=html.indexOf('<script type="module">');
  const moduleLines=html.slice(start).split("\n");
  vm.runInContext(moduleLines.filter(l=>l.includes("= window.__qovarkSheetActions;")||l.includes("const plusBtn = document.getElementById(")||l.includes("plusBtn?.addEventListener('click'")||l.includes("function openFilesAddSheet()")||l.includes("function closeFilesAddSheet()")||/getElementById\('(filesAddBtn|folderAddBtn|filesActionOverlay)'\).*addEventListener/.test(l)).join("\n"),ctx);
  $("plusBtn").click();assert.equal($("bottomSheet")["aria-hidden"],"false");assert.equal($("plusBtn")["aria-expanded"],"true");
  vm.runInContext('closeSheet("bottomSheet","sheetOverlay")',ctx);assert.equal($("plusBtn")["aria-expanded"],"false");
  for(const id of ["filesAddBtn","folderAddBtn"]){
   $(id).click();assert.equal($("filesActionSheet")["aria-hidden"],"false");
   $("filesActionOverlay").click();assert.equal($("filesActionSheet")["aria-hidden"],"true");
  }
 }
});

test("Fast Chat keeps only the previewed attachment and ignores outdated gallery reads",()=>{
 const section=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert.ok(i>0&&j>i);return html.slice(i,j)};
 const node=()=>({style:{},addEventListener(k,f){this[k]=f},replaceChildren(){},append(){},setAttribute(){}});
 const input=node(),reads=[],scans=[];
 const ctx=vm.createContext({globalFileInput:input,attachmentPreviewDiv:node(),document:{createElement:node,getElementById:node},
   pendingFastChatFile:null,pendingAttachment:null,qovarkCropNextGalleryImage:false,auth:{currentUser:{uid:"A"}},activeFastChatId:"one",
   updateActionButton(){},FileReader:class{readAsDataURL(f){reads.push(()=>this.onload({target:{result:f.name}}))}},openQovarkScanCropper:v=>scans.push(v)});
 vm.runInContext(section("  let chatAttachmentRevision","  // Receives the Android native gallery")+
   section("  function clearAttachment()", "  async function sendMessage()")+
   section("  globalFileInput?.addEventListener('cancel'", "  document.getElementById('cancelRedirectBtn')"),ctx);
 const pick=(name,type="image/png")=>input.change({target:{files:[{name,type,size:42}]}});
 pick("private.pdf","application/pdf");assert.equal(ctx.pendingFastChatFile.name,"private.pdf");
 ctx.qovarkCropNextGalleryImage=true;input.cancel();pick("photo.png");reads.shift()();
 assert.equal(ctx.pendingFastChatFile,null);assert.equal(ctx.pendingAttachment.name,"photo.png");assert.equal(scans.length,0);
 pick("slow.png");pick("new.pdf","application/pdf");reads.shift()();
 assert.equal(ctx.pendingAttachment,null);assert.equal(ctx.pendingFastChatFile.name,"new.pdf");
 pick("slow.png");vm.runInContext("clearAttachment()",ctx);reads.shift()();
 assert.equal(ctx.pendingAttachment,null);assert.equal(ctx.pendingFastChatFile,null);
 pick("old.png");ctx.auth.currentUser={uid:"B"};reads.shift()();assert.equal(ctx.pendingAttachment,null);
 ctx.qovarkCropNextGalleryImage=true;pick("scan.png");reads.shift()();assert.deepEqual(scans,["scan.png"]);
});

test("history switches isolate attachments, preserve failed selections and ignore late results",async()=>{
 const block=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert.ok(i>=0&&j>i);return html.slice(i,j)};
 const noop=()=>{},pending={},alerts=[];
 const ctx=vm.createContext({auth:{currentUser:{uid:"A"}},activeFastChatId:"start",chatHistory:[],QOVARK_ACTIVE_CHAT_STATE_ID:"reserved",
  actionBtn:{disabled:true},activeFastChatSendToken:7,activeFastChatRequestToken:5,activeFastChatSendLock:7,
  activeFastChatController:new AbortController(),isTyping:true,hideHUD:noop,
  pendingFastChatFile:{name:"original"},pendingAttachment:null,qovarkCropNextGalleryImage:true,chatAttachmentRevision:0,
  attachmentPreviewDiv:{style:{}},updateActionButton:noop,saveLocalFastChatFor:noop,syncPendingLocalChatBackups:noop,
  loadLocalFastChatThread:()=>null,clearQovarkNewChatPending:noop,renderChatMessagesIntoMainFeed:noop,
  markLocalFastChatThreadClean:noop,setHistoryOpen:noop,updateScrollBottomButton:noop,showToast:m=>alerts.push(m),
  fetchSupabaseFastChat:(_,id)=>new Promise(resolve=>pending[id]=resolve)});
 vm.runInContext(block("  let chatSelectionRevision","  let activeFastChatOwnerUid")+block("  function clearAttachment()","  async function sendMessage()")+block("  async function openFastChatById","  async function initializeSharedActiveFastChat"),ctx);
 const open=id=>ctx.openFastChatById(id,"A"),messages=[{sender:"user",text:"fixture"}];
 const signal=ctx.activeFastChatController.signal;
 const failed=open("empty");await Promise.resolve();pending.empty([]);await failed;
 assert.equal(ctx.pendingFastChatFile.name,"original");assert.equal(alerts.length,1);
 const same=open("start");await Promise.resolve();pending.start(messages);await same;
 assert.equal(ctx.pendingFastChatFile.name,"original");
 assert.equal(signal.aborted,false);assert.equal(ctx.actionBtn.disabled,true);
 const first=open("slow");await Promise.resolve();const second=open("newer");await Promise.resolve();
 pending.newer(messages);await second;assert.equal(ctx.pendingFastChatFile,null);assert.equal(ctx.qovarkCropNextGalleryImage,false);
 assert.equal(signal.aborted,true);assert.equal(ctx.actionBtn.disabled,false);
 assert.equal(ctx.activeFastChatSendLock,null);assert.equal(ctx.isTyping,false);
 assert.equal(ctx.activeFastChatSendToken,8);assert.equal(ctx.activeFastChatRequestToken,6);
 ctx.actionBtn.disabled=true;ctx.activeFastChatSendLock=9;
 ctx.pendingAttachment={name:"fresh"};pending.slow(messages);await first;
 assert.equal(ctx.activeFastChatId,"newer");assert.equal(ctx.pendingAttachment.name,"fresh");assert.equal(ctx.activeFastChatSendLock,9);assert.equal(ctx.actionBtn.disabled,true);
 const old=open("old");await Promise.resolve();ctx.auth.currentUser={uid:"B"};pending.old(messages);await old;
 assert.equal(ctx.activeFastChatId,"newer");assert.equal(alerts.length,1);
});

test("late Fast Chat authentication, network failures and deltas cannot affect a newer chat",async()=>{
 const start=html.indexOf("  async function getAIResponse("),end=html.indexOf("    function showConnectionError()",start);
 assert.ok(start>=0&&end>start);
 for(const phase of ["auth","failure","delta","busy","normal"]){
  let release,entered,hidden=0,posts=0,output="";
  const waiting=new Promise(r=>entered=r),pause=new Promise(r=>release=r);
  const ctx=vm.createContext({auth:{currentUser:{uid:"A",async getIdToken(){if(phase==="auth"){entered();await pause}return "mock"}}},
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
