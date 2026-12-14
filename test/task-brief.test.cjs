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
