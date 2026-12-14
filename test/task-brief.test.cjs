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
    constructor(){this.children=[];this.hidden=false;this.value="";this.textContent="";this.classList={contains:()=>false};this.listeners={};}
    append(...v){this.children.push(...v);}
    appendChild(v){this.append(v);return v;}
    querySelector(selector){return this.children.find(v=>v.className===selector.slice(1))||this.selectors?.[selector]||null;}
    addEventListener(event,cb){this.listeners[event]=cb;}
    click(){this.listeners.click?.();this.onclick?.();}
    dispatchEvent(){}
  }
  const ids=Object.fromEntries(["dwPromptInput","secureDeepReportToggle","qovarkTaskBrief","selectedCategoryLabel","selectedCategoryIcon","reportFormatModal"].map(id=>[id,new Element()]));
  ids.qovarkTaskBrief.selectors=Object.fromEntries(["[data-brief-category]","[data-brief-review]","[data-brief-guidance]"].map(s=>[s,new Element()]));
  const ctx=vm.createContext({
    auth:{currentUser:{uid:"A"}},activeFastChatId:"chat-A",
    document:{getElementById:id=>ids[id],createElement:()=>new Element()},
    selectedFilesForDeepWork:[],selectedFileForDeepWork:null,selectedTaskCategory:null,pendingModalTaskCategory:null,selectedReportOutputFormat:null,pendingDeepAnalysisSubmit:false,deepValidationAttempted:false,isSelectingFilesForDeepWork:false,isDeepModeActive:false,deepAnalysisSubmissionGeneration:1,qovarkDeepAnalysisSubmitting:false,
    taskCategoriesList:["Code & Tech","Research & Docs","Business Plans","Data Synthesis"].map(id=>({id,label:id,icon:"fa-test"})),
    requireSignedIn:()=>!!ctx.auth.currentUser,showToast:()=>{},updateNavLockState:()=>{},validateDeepAnalysisForm:()=>{},
    createQovarkClientRequestId:()=>"unique",Event:class{},
    switchTab:(i,opts)=>{ctx.pending=opts.onDeepAnalysisEntry;assert.equal(i,2);}
  });
  const api=vm.runInContext(code+`({suggest:suggestQovarkTaskCategory,recommend:shouldRecommendDeepAnalysis,add:addFastChatDeepAnalysisHandoff,clear:clearQovarkBrief,render:renderQovarkBrief})`,ctx);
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
 assert.match(html,/addFastChatDeepAnalysisHandoff\(latestAnswerNode, handoffFile, message, sendingUid, sendingChatId\)/);
});
