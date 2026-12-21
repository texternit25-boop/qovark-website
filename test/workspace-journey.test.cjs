const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const html = fs.readFileSync(require.resolve("../qovark-workspace.html"),"utf8");
function block(start,end) {
  const a = html.indexOf(start), b = html.indexOf(end,a);
  assert.ok(a >= 0 && b > a,start);
  return html.slice(a,b);
}

function storage() {
  return Object.create({
    getItem(key){return this[key] ?? null;},
    setItem(key,value){this[key]=String(value);},
    removeItem(key){delete this[key];}
  });
}

function setup(cache = storage(), persistent = storage()) {
  const nodes = new Map();
  function node(id) {
    return {id, value:"", children:[], classList:{add(){},remove(){},toggle(){},contains(){return false;}},
      appendChild(child){this.append(child);},append(...args){this.children.push(...args);this.firstChild ||= args[0];},
      replaceChildren(){this.children=[];},querySelectorAll(){return [];},querySelector(){return null;},
      style:{setProperty(){}},setAttribute(){},addEventListener(name,fn){this["on"+name]=fn;},
      click(){return this.onclick?.({target:this,currentTarget:this});},closest(){return this;},add(){}};
  }
  function get(id) {
    if (!nodes.has(id)) nodes.set(id,node(id));
    return nodes.get(id);
  }
  get("historySidebar").querySelector = () => get("toolbar");
  const ctx = vm.createContext({
    auth:{currentUser:{uid:"A"}}, activeFastChatId:"chat", crypto, File, FormData,
    document:{getElementById:get,createElement:node,querySelectorAll:()=>[],
      addEventListener(name,fn){ctx.capture = fn;}},
    window:{addEventListener(){},prompt:()=>"Thesis"},Option:function(){},
    sessionStorage:cache, localStorage:persistent,
    setTimeout(){},clearTimeout(){},texterSecurityScopes:{},texterSecurityPin:null,
    showToast(){},chatHistory:[{id:"1",sender:"user",text:"Use my references"},{sender:"ai",text:"Mock"},
      {id:"2",sender:"user",text:"Audit my draft"},{sender:"ai",text:"Mock response"}],
    selectedTaskCategory:null,taskCategoriesList:[{id:"Research & Docs",label:"Research"}],
    qovarkDeepAnalysisSubmitting:false,selectedFilesForDeepWork:[],myFilesData:[],myPagesData:[],
    isDeepModeActive:false,setHistoryOpen(){},updateNavLockState(){},renderDeepWorkFileZone(){},
    switchTab(tab,opts){ctx.tab=tab;if(opts?.brief)ctx.showBrief(opts.briefOwner,opts.briefKey,opts.brief);},
    deepAnalysisSubmissionGeneration:0,deepValidationAttempted:false,currentFolderId:null,
    loadQovarkExportCapabilities:async()=>({}),analyzeQovarkOutputIntent:()=>({}),
    syncQovarkDeepFormatOptions(text,format){ctx.selectedReportOutputFormat=format;return {policy:{pdf:{allowed:true}}};},
    qovarkBuildFormatPolicy:()=>({intent:{},policy:{pdf:{allowed:true}}}),
    showHUD(){}, hideHUD(){}, requireSignedIn:()=>true, loadPxxlWorkspace:async()=>{},
    loadPxxlAlerts:async()=>{}, mapPxxlPage:page=>({...page}), readStoredDeepAnalysisJobs:()=>[],
    posts:[], async pxxlRequest(path,opts){
      if(path.endsWith("organizer")) return opts ? {revision:1} : {entries:{},revision:0};
      assert.equal(path,"/api/intellix/submit");
      ctx.posts.push(opts.body);
      if(ctx.fail)throw Error("Rejected");
      return {page:{id:"report",title:"Review"}};
    }
  });
  vm.runInContext([
    block("  function shouldRecommendDeepAnalysis(","  function createQovarkAIPrinciple("),
    block("  function syncDeepWorkFileSelection()", "  let deepWorkPreviewRequestId"),
    block("  function validateDeepAnalysisForm(", "\n  }\n")+"\n  }",
    block("  async function actuallySubmitDeepAnalysis()", "  // Google authentication. Browser preview")
  ].join("\n"),ctx);
  ctx.get = get;
  ctx.w = ctx.workspaceFor("A");
  return ctx;
}
function clickRun(ctx,id="runAnalysisBtn"){
  return ctx.capture({target:ctx.get(id),preventDefault(){},stopImmediatePropagation(){}});
}
function handoff(c,file=null) {
  const message = c.get("answer");
  c.addFastChatDeepAnalysisHandoff(message,file,"Audit my draft");
  const action = message.children[0].children[1];
  assert.equal(action.textContent,"Open in Deep Analysis");
  assert.equal(c.tab,undefined);
  action.click();
}
test("ordinary chat stays in chat, a document review prepares an editable brief only",()=>{
  const c=setup();
  assert.equal(c.shouldRecommendDeepAnalysis("Hello there"),false);
  assert.equal(c.shouldRecommendDeepAnalysis("Compare these papers"),true);
  assert.equal(c.makeBrief("Investigate trends","","table.csv").category,"Data Synthesis");
  handoff(c);
  assert.equal(c.tab,2);
  assert.match(c.get("dwPromptInput").value,/Use my references[\s\S]+Key questions[\s\S]+Deliverable/);
  assert.equal(c.posts.length,0);
  c.get("freshBrief").click();
  assert.equal(c.posts.length,0);
  assert.equal(c.get("dwPromptInput").value,"");
});
test("confirm once, reuse canonical sources and link report and chat to intentional project",async()=>{
  const c=setup();
  handoff(c,new File(["mock"],"paper.pdf"));
  assert.equal(c.myFilesData.length,0);
  c.qovarkSaveFilesToAccount=async(files,done)=>done([{id:"saved"}]);
  await c.get("keepSources").click();
  assert.deepEqual(Object.keys(c.snapshot(c.w)).filter(k=>k.startsWith("project:")),[]);
  c.w.tasks=true;
  c.refreshWork(c.w);
  c.get("projectList").children[0].click();
  const key=Object.keys(c.snapshot(c.w)).find(k=>k.startsWith("project:"));
  assert.ok(key);
  const select=c.projectPicker(c.w,c.w.draft,c.snapshot(c.w),"Brief");
  select.value=key;
  select.onchange();
  await Promise.all([clickRun(c),clickRun(c)]);
 
  assert.equal(c.posts.length,1);
  assert.equal(c.posts[0].get("fileId"),"saved");
  assert.equal(c.posts[0].get("file"),null);
  assert.equal(c.snapshot(c.w)["link:task:report"],key);
  assert.equal(c.snapshot(c.w)["task:report"],"chat");
  assert.equal(c.w.draft,"");
  assert.equal(c.myPagesData.length,1);
});
test("failed confirmation retains text and permits explicit retry without a file",async()=>{
  const c=setup();
  handoff(c);
  c.fail=true;
  await clickRun(c);
  assert.ok(c.w.draft);
  assert.equal(c.myPagesData.length,0);
  c.fail=false;
  await clickRun(c);
  assert.equal(c.posts.length,2);
  assert.equal(c.myPagesData.length,1);
});
test("same-tab refresh restores draft and blocks silent omission of temporary files",async()=>{
  const cache=storage(), c=setup(cache);
  handoff(c,new File(["sample"],"source.txt"));
  c.get("dwPromptInput").value="Edited";
  c.saveBrief();
  const next=setup(cache), key=cache.getItem(c.w.key+".active");
  next.openBrief(next.w,key,next.readBrief(next.snapshot(next.w)[key]));
  assert.equal(next.get("dwPromptInput").value,"Edited");
  assert.equal(next.selectedFilesForDeepWork[0].missing,true);
  assert.equal(next.validateDeepAnalysisForm().isValid,false);
  next.auth.currentUser.uid="B";
  const other=next.workspaceFor("B");
  assert.equal(Object.keys(next.snapshot(other)).length,0);
  next.editWork(next.w,{"project:old":"unsafe"});
  assert.equal(next.snapshot(other)["project:old"],undefined);
});
test("remote sync merges unrelated edits and ignores a late response after switching accounts",async()=>{
  const c=setup();
  c.editWork(c.w,{"alias:chat":"New title"});
  let body;
  c.pxxlRequest=async(url,opts)=>opts?(body=JSON.parse(opts.body),{revision:5}):{revision:4,entries:{"project:1":"Study"}};
  await c.syncWork(c.w);
  assert.equal(body.revision,4);
  assert.equal(body.entries["project:1"],"Study");
  assert.equal(body.entries["alias:chat"],"New title");
  const pending=c.syncWork(c.w);
  c.auth.currentUser.uid="B";
  const other=c.workspaceFor("B");
  await pending;
  assert.equal(Object.keys(c.snapshot(other)).length,0);
});

test("a stale confirmation after an edit, cancelled PIN or account switch cannot submit",async()=>{
  for(const change of ["edit","account","cancel"]){
    const c=setup();
    handoff(c);
    c.get("secureDeepReportToggle").checked=true;
    let proceed;
    c.requestPinAccess=async options=>{proceed=options.onSuccess;};
    await clickRun(c);
    assert.equal(typeof proceed,"function");
    assert.equal(c.posts.length,0);
    if(change==="edit") c.get("dwPromptInput").value="Changed after review";
    if(change==="account") c.auth.currentUser.uid="B";
    if(change!=="cancel") await proceed();
    assert.equal(c.posts.length,0);
  }
});
test("an edit during the submission is not lost when acceptance arrives",async()=>{
  const c=setup();
  handoff(c);
  const original=c.w.draft;
  c.pxxlRequest=async url=>{
    if(url.endsWith("organizer")) return {entries:{},revision:0};
    c.get("dwPromptInput").value="Additional edits";
    c.saveBrief();
    return {page:{id:"accepted"}};
  };
  await clickRun(c);
  assert.equal(c.snapshot(c.w)[original],undefined);
  assert.equal(c.snapshot(c.w)["task:accepted"],"chat");
  assert.equal(c.readBrief(c.snapshot(c.w)[c.w.draft]).text,"Additional edits");
});
test("standalone completed reports open the existing protected reader without resubmission",()=>{
  const c=setup(), report={id:"ready",status:"ready",title:"Thesis",is_secured:true};
  c.myPagesData.push(report);
  c.w.tasks=true;
  c.openReportReader=page=>{c.opened=page;};
  c.refreshWork(c.w);
  const section=c.get("projectList").children.find(el=>el.id==="section");
  const row=section.children.find(el=>el.id==="article");
  row.children[0].click();
  assert.equal(c.opened,report);
  assert.equal(c.posts.length,0);
});
test("two offline edits to the same draft retain both versions",async()=>{
  const c=setup();
  const draft=text=>JSON.stringify({text,files:[]});
  c.w.base={"draft:1":draft("original")};
  c.editWork(c.w,{"draft:1":draft("local")});
  c.pxxlRequest=async(url,opts)=>opts?{revision:3}:{revision:2,entries:{"draft:1":draft("remote")}};
  await c.syncWork(c.w);
  assert.deepEqual(Object.values(c.snapshot(c.w)).map(v=>JSON.parse(v).text).sort(),["local","remote"]);
});

test("mobile project file enters Files only through its PIN-gated tab",()=>{
  const c=setup();
  let unlock,opened;
  Object.assign(c,{
    isDesktopWorkspace:()=>false, scopeForTab:()=>"files",texterSecurityScopes:{files:true},
    requestPinAccess:opts=>{unlock=opts.onSuccess;},
    renderFiles(){},updateDeepFileSelectionUI(){},openFileViewer:file=>{opened=file;}
  });
  for(const id of ["deepWorkPage","pagesView","filesView","alertsView","servicesView","chatContainer",
    "fastInputArea","scrollToBottomBtn","navPages","navFiles","centerNavBtn","navAlerts","navServices","navChatDesktop"]) c[id]=c.get(id);
  vm.runInContext(block("  function switchTab(index,","  centerNavBtn?.addEventListener"),c);
  c.myFilesData.push({type:"file",id:"saved",name:"Notes"});
  c.editWork(c.w,{"project:1":"Study","link:file:saved":"project:1"});
  c.w.tasks=true;
  c.refreshWork(c.w);
  c.get("projectList").children.find(el=>el.id==="section").children.find(el=>el.id==="article").children[0].click();
  assert.equal(opened,undefined);
  assert.equal(typeof unlock,"function");
  unlock();
  assert.equal(opened,c.myFilesData[0]);
  assert.equal(c.currentTabIndex,1);
  opened=undefined;
  c.auth.currentUser.uid="B";
  unlock();
  assert.equal(opened,undefined);
});

test("PIN lock removes legacy snapshots, draft DOM and session data even with sync pending",async()=>{
  const legacy=storage();
  legacy.setItem("qovark.organizer.1.A","PRIVATE");
  legacy.setItem("other","keep");
  const c=setup(storage(),legacy);
  handoff(c);
  c.get("dwPromptInput").value="PRIVATE";
  c.saveBrief();
  assert.deepEqual(Object.keys(legacy),["other"]);
  assert.match(JSON.stringify(c.sessionStorage),/PRIVATE/);
  const pending=c.syncWork(c.w);
  c.get("qovarkAppLockShield").style.display="flex";
  c.lockOrganizer();
  await pending;
  assert.equal(c.get("dwPromptInput").value,"");
  assert.equal(c.currentWork(c.w),false);
  assert.deepEqual(Object.keys(c.sessionStorage),[]);
  c.get("qovarkAppLockShield").style.display="none";
  c.unlockOrganizer();
  assert.equal(c.get("dwPromptInput").value,"PRIVATE");
  c.get("secureDeepReportToggle").checked=true;
  c.saveBrief();
  assert.doesNotMatch(JSON.stringify(c.sessionStorage),/PRIVATE/);
});
test("switching identities during lock cannot restore the previous brief",()=>{
  const c=setup();
  handoff(c);
  c.lockOrganizer();
  c.auth.currentUser.uid="B";
  c.unlockOrganizer();
  assert.equal(c.get("dwPromptInput").value,"");
  assert.equal(Object.keys(c.snapshot(c.workspaceFor("B"))).length,0);
  assert.deepEqual(Object.keys(c.sessionStorage),[]);
});
test("PIN-scoped briefs stay out of both storage areas, even after successful sync",async()=>{
  const c=setup();
  c.texterSecurityScopes.deepWork=true;
  c.texterSecurityPin="test";
  handoff(c);
  await c.syncWork(c.w);
  assert.doesNotMatch(JSON.stringify([c.localStorage,c.sessionStorage]),/Audit my draft/);
  c.texterSecurityPin=null;
  c.lockOrganizer();
  c.unlockOrganizer();
  c.saveBrief();
  assert.equal(c.get("dwPromptInput").value,"");
  assert.match(c.readBrief(c.snapshot(c.w)[c.w.draft]).text,/Audit my draft/);
});

test("explicit report focus stays in its conversation and survives same-tab refresh",()=>{
  const cache=storage(), c=setup(cache);
  c.editWork(c.w,{"task:one":"chat","link:task:one":"project:study"});
  const context=c.reportContext(c.w,{id:"one",source_files:[{source_doc_id:"source"}],content:"private"});
  assert.equal(context.sources[0].documentId,"source");
  assert.equal(JSON.stringify(context).includes("private"),false);
  c.selectReport(c.w,context);
  const next=setup(cache);
  assert.equal(next.currentReport(next.w,"chat"),"one");
  assert.equal(next.currentReport(next.w,"different"),null);
  next.selectReport(next.w,null);
  assert.equal(next.currentReport(next.w,"chat"),null);
});

test("only approved suggestions from this topic are carried into the editable brief",()=>{
  const c=setup();
  const turns=c.relevantTurns([{sender:"user",text:"Unrelated old project"},
    {sender:"user",text:"New topic: review two articles"},{sender:"ai",text:"Compare methods"},
    {sender:"user",text:"Yes, use the supplied evidence"}]);
  assert.equal(turns.length,2);
  assert.equal(turns[1].approved,"Compare methods");
});

test("a revision is a new confirmed report with inherited project and stable root, including after refresh",async()=>{
  const cache=storage(), c=setup(cache);
  const first={id:"one",title:"Original",prompt:"Check citations",status:"ready",category:"Research & Docs",
    source_files:[{file_name:"book.pdf",source_doc_id:"book"}]};
  c.myFilesData.push({id:"book",name:"book.pdf",type:"file"});
  c.editWork(c.w,{"task:one":"chat","link:task:one":"project:thesis"});
  c.prepareNextVersion(c.w,first,"Correct page 8");
  assert.equal(c.posts.length,0);
  const next=setup(cache);
  next.myFilesData=c.myFilesData;
  const key=cache.getItem(c.w.key+".active");
  next.openBrief(next.w,key,next.readBrief(next.snapshot(next.w)[key]));
  await clickRun(next);
  assert.equal(next.posts.length,1);
  assert.equal(next.posts[0].get("revisionOf"),"one");
  assert.equal(next.posts[0].get("fileId"),"book");
  assert.match(next.posts[0].get("instructions"),/Check citations[\s\S]*Correct page 8/);
  assert.equal(first.prompt,"Check citations");
  const context=next.reportContext(next.w,{id:"report"});
  assert.equal(context.taskId,"one");
  assert.equal(context.previousId,"one");
  assert.equal(context.chatId,"chat");
  assert.equal(context.projectId,"project:thesis");
});

test("failed jobs reuse their source and root; a missing document blocks confirmation",async()=>{
  const c=setup();
  const failed={id:"failed",status:"failed",category:"Research & Docs",prompt:"Audit",
    source_files:[{source_doc_id:"missing",file_name:"gone.txt"}]};
  c.prepareNextVersion(c.w,failed,"",true);
  assert.equal(c.validateDeepAnalysisForm().isValid,false);
  assert.equal(c.posts.length,0);
  c.selectedFilesForDeepWork=[{type:"file",id:"replacement",name:"new.txt"}];
  await clickRun(c);
  assert.equal(c.posts[0].get("revisionOf"),null);
  assert.equal(c.snapshot(c.w)["link:root:report"],"failed");
  assert.equal(c.snapshot(c.w)["link:retry:failed"],"report");
});

test("sync failures retain edits and only acknowledged writes report success",async()=>{
  const c=setup();
  c.editWork(c.w,{"project:a":"A"});
  c.pxxlRequest=async()=>{throw Error("offline");};
  await c.syncWork(c.w);
  assert.match(c.w.status,/unavailable/);
  c.pxxlRequest=async(_,opts)=>opts?{}:{revision:4,entries:{}};
  await c.syncWork(c.w);
  assert.equal(c.w.changes["project:a"],"A");
  assert.match(c.w.status,/unavailable/);
  c.pxxlRequest=async(_,opts)=>opts?{revision:5}:{revision:4,entries:{}};
  await c.syncWork(c.w);
  assert.equal(c.w.status,"Projects synced");
  assert.equal(c.w.base["project:a"],"A");
  c.pxxlRequest=async()=>({revision:2,entries:{}});
  await c.syncWork(c.w);
  assert.equal(c.w.base["project:a"],"A");
});

test("a delayed response cannot change a detached or switched conversation",async()=>{
  const c=setup();
  c.editWork(c.w,{"task:r":"chat"});
  c.selectReport(c.w,c.reportContext(c.w,{id:"r"}));
  c.pxxlRequest=async()=>({page:{id:"r",status:"ready",prompt:"private"}});
  const pending=c.resumeVersion(c.w,"r","Revise");
  c.activeFastChatId="another";
  await pending;
  assert.equal(c.tab,undefined);
  assert.equal(c.posts.length,0);
});
