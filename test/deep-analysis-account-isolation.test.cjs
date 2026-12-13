
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const html = fs.readFileSync(path.join(__dirname, "..", "qovark-workspace.html"), "utf8");
const start = html.indexOf("  const qovarkDeepAnalysisJobsStoragePrefix");
const end = html.indexOf("  async function actuallySubmitDeepAnalysis", start);
assert.ok(start >= 0 && end > start);
const block = html.slice(start, end);

// Execute production progress handlers with a minimal DOM and fake network.
function createHarness() {
  class Element {
constructor(){this.children=[];this.dataset={};this.style={};this.classList={remove:()=>{}};this.textContent='';}
get innerText(){return this.style.display==='none'?'':this.textContent+' '+this.children.map(c=>c.innerText).join(' ')}
setAttribute(){}
get isConnected(){return this===root||this.parent?.isConnected||false}
get firstChild(){return this.children[0]||null}
insertBefore(el,before){el.parent=this;this.children.splice(this.children.indexOf(before),0,el)}
appendChild(el){this.append(el);return el}
append(...elts){for(let el of elts){el.parent=this;this.children.push(el)}}
replaceChildren(){for(let el of this.children)el.parent=null;this.children=[]}
remove(){if(this.parent)this.parent.children=this.parent.children.filter(c=>c!==this);this.parent=null}
byId(id){if(this.id===id)return this;for(let e of this.children){let found=e.byId(id);if(found)return found}return null}
}
const root=new Element();root.id="pagesDeepAnalysisPanel";
for(let id of ['pagesEmptyState','pagesList']){let child=new Element();child.id=id;root.append(child)}
const document={getElementById:id=>root.byId(id),createElement:()=>new Element(),addEventListener:()=>{}}, window={};
 
  const storage = new Map();
  const localStorage = { getItem: key => storage.get(key) || null, setItem: (key,value) => storage.set(key,value) };
  let listener;
  const auth = {currentUser:null,onAuthStateChanged: cb => listener=cb};
  let requests=0, respond, requested;
  const requestStarted = new Promise(resolve=>requested=resolve);
  const response = new Promise(resolve=>respond=resolve);
  const fetch=()=>{requests++;requested();return response};
  const ctx = vm.createContext({document,localStorage,auth,AbortController,fetch,
    PXXL_API_BASE:"https://test.invalid",console,TextDecoder,setTimeout,
    qovarkClearInlineAnalysis:()=>{},qovarkReportDraftRestricted:()=>false,qovarkPaintInlineAnalysis:()=>{},
    loadPxxlWorkspace:async()=>{}});
  const api = vm.runInContext(block + `
    ({update: updateDeepAnalysisProgressCard,connect:connectDeepAnalysisProgress,
       save:upsertStoredDeepAnalysisJob, cards:qovarkDeepAnalysisProgressCards,
       streams:qovarkDeepAnalysisProgressStreams, sync:syncDeepAnalysisProgressFromWorkspace, snapshot:applyDeepAnalysisSnapshot, event:applyDeepAnalysisProgressEvent})
  `,ctx);
  return { ...api, root, requestStarted, respond, get requests(){return requests},
    switchUser(uid,token=async()=>"fake"){auth.currentUser=uid?{uid,getIdToken:token}:null;listener(auth.currentUser);return auth.currentUser;} };
}

const record = {documentId:"old-doc",title:"private title",status:"queued",reportStatus:"draft"};
test("sign-out and identity change remove cards and preserve the next account's own saved entries", async()=>{
  const h=createHarness();h.switchUser("A");
  h.update(record,"private draft");
  h.save("B",{documentId:"b",title:"B report",status:"completed",reportStatus:"final"});
  assert.doesNotMatch(h.root.innerText,/private draft/);
  assert.equal(h.cards.get("old-doc").record.draft,"private draft");
  h.switchUser(null);
  assert.doesNotMatch(h.root.innerText,/private title|private draft/);
  h.switchUser("B");
  assert.doesNotMatch(h.root.innerText,/B report/);
  assert.equal(h.cards.get("b").record.title,"B report");
  assert.doesNotMatch(h.root.innerText,/private title|private draft/);
  assert.equal(h.cards.size,1);
});
test("old token completion cannot start a request after switching identity",async()=>{
  const h=createHarness();let resolveToken;
  const a=h.switchUser("A",()=>new Promise(r=>resolveToken=r));
  const p=h.connect("A",a,record);const ctrl=h.streams.get(record.documentId);
  h.switchUser("B");resolveToken("old-token");await p;
  assert.equal(ctrl.signal.aborted,true);
  assert.equal(h.requests,0);
  assert.doesNotMatch(h.root.innerText,/private title/);
});
test("late 404 from the old account cannot recreate removed progress cards",async()=>{
  const h=createHarness(),a=h.switchUser("A");
  const p=h.connect("A",a,record);await h.requestStarted;
  h.switchUser("B");
  let cancelled=false;
  h.respond({status:404,body:{cancel:async()=>{cancelled=true}}});
  await p;
  assert.equal(cancelled,true);
  assert.doesNotMatch(h.root.innerText,/private title/);
  assert.equal(h.cards.size,0);
});


test("discover a task started on another device and stop it when the authoritative workspace removes it",async()=>{
  const h=createHarness(),a=h.switchUser("A");
  h.sync("A",a,[{id:"remote",title:"Remote task",sourceStatus:"processing"}]);
  await h.requestStarted;
  const controller=h.streams.get("remote");
  assert.equal(h.requests,1);assert.equal(h.cards.get("remote").record.title,"Remote task");
  assert.doesNotMatch(h.root.innerText,/Remote task/);
  h.sync("A",a,[{id:"remote",title:"Remote task",sourceStatus:"processing"}]);
  assert.equal(h.requests,1);
  h.sync("A",a,[{id:"remote",title:"Remote task",sourceStatus:"ai_completed"}]);
  assert.equal(controller.signal.aborted,true);assert.equal(h.cards.size,0);
  h.respond({status:404});await new Promise(r=>setTimeout(r,0));
  assert.equal(h.cards.size,0);
});
test("stale workspace from a different account does not create cards",()=>{
 const h=createHarness(),a=h.switchUser("A");h.switchUser("B");
 h.sync("A",a,[{id:"remote",title:"Old owner",sourceStatus:"processing"}]);
 assert.equal(h.cards.size,0);assert.equal(h.requests,0);
});
test("protected progress clears draft contents, including duplicate or late events",()=>{
 const h=createHarness();h.switchUser("A");
 const r={documentId:"secured",title:"Protected report",status:"processing",reportStatus:"draft",sequence:1};
 h.update(r,"previous draft");assert.equal(h.cards.get("secured").record.draft,"previous draft");assert.doesNotMatch(h.root.innerText,/previous draft/);
 h.snapshot("A",r,{status:"processing",reportStatus:"draft",sequence:2,draftRestricted:true,draftSnapshot:"not-visible"});
 h.event("A",r,{sequence:3,stage:"drafting_report",reportStatus:"draft",draftRestricted:true,reportDelta:"hidden delta"});
 const card=h.cards.get("secured");assert.equal(card.draft.textContent,"");assert.equal(card.draft.style.display,"none");
 h.switchUser(null);
});
test("legacy 404 does not reconnect on every workspace refresh",async()=>{
 const h=createHarness(),a=h.switchUser("A"),pages=[{id:"legacy",sourceStatus:"processing"}];
 h.sync("A",a,pages);await h.requestStarted;h.respond({status:404});
 await new Promise(r=>setTimeout(r,0));h.sync("A",a,pages);
 assert.equal(h.requests,1);assert.equal(h.cards.size,0);
});



// Report-reader rendering regressions.
{
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const candidates=[process.env.QOVARK_READER_HTML,path.join(__dirname,'../qovark-workspace.html'),path.join(__dirname,'../../main/assets/index.html')].filter(Boolean);
const html=fs.readFileSync(candidates.find(p=>fs.existsSync(p)),'utf8');
function extract(a,b){const i=html.indexOf(a),j=html.indexOf(b,i);assert.ok(i>=0&&j>i);return html.slice(i,j);}
const functions=extract('  function escapeHTML(value)','  async function submitQovarkRating')+
 extract('  let qovarkReaderOwner = null;','  let activeBookingAnalyst = null;');
function harness(){
 class Element{
  constructor(){this.children=[];this.dataset={};this.style={};this.hidden=false;this._html='';this.classList={contains:()=>this.open};}
  set textContent(v){this._html=String(v);this.children=[];}
  get textContent(){return this._html+this.children.map(c=>c.textContent).join(' ');}
  set innerHTML(v){this._html=String(v);this.children=[];}
  get innerHTML(){return this._html;}
  replaceChildren(...nodes){this.children=nodes;this._html='';}
  setAttribute(){}
  querySelector(){return {scrollTop:0};}
 }
 const ids=Object.fromEntries(['reportReaderModal','readerReportContent','qovarkInlineAnalysisStatus','readerOverviewStatus','readerReportPreviewLabel','qovarkDeepReportPrinciple'].map(id=>[id,new Element()]));
 ids.reportReaderModal.open=true;
 const auth={currentUser:{uid:'A'}},texterSecurityScopes={};
 let requests=0,resolve;
 const pxxlRequest=()=>{requests++;return new Promise(r=>resolve=r);};
 const ctx=vm.createContext({document:{hidden:false,getElementById:id=>ids[id],createElement:()=>new Element()},
 auth,texterSecurityScopes,pxxlRequest,mapPxxlPage:x=>x,activeReaderPage:null,showReportReader:()=>{}});
 const api=vm.runInContext(functions+`({
 open(page){activeReaderPage=page;qovarkReaderOwner=auth.currentUser.uid;},
 paint:qovarkPaintInlineAnalysis,clear:qovarkClearInlineAnalysis,refresh:qovarkRefreshOpenAnalysisReader
 })`,ctx);
 return {...api,ids,auth,texterSecurityScopes,ctx,get requests(){return requests},respond:v=>resolve(v)};
}
const pending={id:'doc',status:'in-progress',sourceStatus:'processing'};
const update={documentId:'doc',stage:'drafting_report',status:'processing',completedUnits:1,totalUnits:3,draft:'# Heading\n\n**Bold**\n* Item\n<script>unsafe()</script>'};
test('stream markdown renders in the active report, with a live icon and no draft export state',()=>{
 const h=harness();h.open({...pending});h.paint(update);
 const {readerReportContent:body,qovarkInlineAnalysisStatus:status,reportReaderModal:reader}=h.ids;
 assert.match(body.innerHTML,/<h1[^>]*>Heading<\/h1>/);assert.match(body.innerHTML,/<strong>Bold<\/strong>/);
 assert.match(body.innerHTML,/<li[^>]*>Item<\/li>/);assert.doesNotMatch(body.innerHTML,/<script>/);
 assert.match(status.children[0].className,/fa-fade/);assert.match(status.textContent,/1 of 3/);
 assert.equal(reader.dataset.analysisLive,'true');assert.equal(h.ctx.activeReaderPage.content,undefined);
});
test('draft never paints another report, another user, a closed reader or a ready report',()=>{
 const h=harness();h.open({...pending,id:'different'});h.paint(update);assert.equal(h.ids.readerReportContent.innerHTML,'');
 h.open({...pending});h.auth.currentUser={uid:'B'};h.paint(update);assert.equal(h.ids.readerReportContent.innerHTML,'');
 h.open({...pending});h.ids.reportReaderModal.open=false;h.paint(update);assert.equal(h.ids.readerReportContent.innerHTML,'');
 h.ids.reportReaderModal.open=true;h.open({...pending,sourceStatus:'ai_completed',status:'ready'});
 h.ids.readerReportContent.innerHTML='Validated report';h.paint(update);assert.equal(h.ids.readerReportContent.innerHTML,'Validated report');
});
test('protected scope wipes an active draft, and terminal state never keeps an unfinished draft',()=>{
 const h=harness();h.open({...pending});h.paint(update);assert.match(h.ids.readerReportContent.innerHTML,/Heading/);
 h.texterSecurityScopes.reports=true;h.paint(update);assert.equal(h.ids.readerReportContent.innerHTML,'');
 assert.match(h.ids.qovarkInlineAnalysisStatus.textContent,/Protected report/);
 h.texterSecurityScopes.reports=false;h.paint(update);h.paint({...update,status:'completed',reportStatus:'final'});
 assert.equal(h.ids.readerReportContent.innerHTML,'');assert.match(h.ids.qovarkInlineAnalysisStatus.textContent,/Report ready/);
 h.clear();assert.equal(h.ids.reportReaderModal.dataset.analysisLive,undefined);
});
test('a protected completion requires reopening and late final retrieval cannot update a new account',async()=>{
 const h=harness();h.open({...pending,is_secured:true});
 await h.refresh([{id:'doc',status:'ready'}],'A');assert.equal(h.requests,0);
 h.open({...pending});const done=h.refresh([{id:'doc',status:'ready'}],'A');
 assert.equal(h.requests,1);h.auth.currentUser={uid:'B'};h.respond({page:{id:'doc',status:'ready',content:'private'}});
 await done;assert.doesNotMatch(h.ids.readerReportContent.innerHTML,/private/);
});

test('each real worker stage has a distinct animated icon and accurate label',()=>{
 const h=harness();h.open({...pending});
 const expected={
  queued:['fa-hourglass-half','Queued'],
  validating_sources:['fa-magnifying-glass','Checking sources'],
  extracting_sources:['fa-file-lines','Reading sources'],
  analysing_sections:['fa-brain','Analysing sections'],
  reviewing_visuals:['fa-eye','Reviewing visuals'],
  synthesising_evidence:['fa-layer-group','Combining evidence'],
  drafting_report:['fa-pen-nib','Writing report'],
  validating_report:['fa-list-check','Checking report'],
  saving_report:['fa-floppy-disk','Saving report']
 };
 for(const [stage,[icon,label]] of Object.entries(expected)){
  h.paint({...update,stage});
  const banner=h.ids.qovarkInlineAnalysisStatus;
  assert.equal(banner.children[0].className,'fa-solid '+icon+' fa-fade');
  assert.equal(banner.children[1].textContent,label);
 }
 h.paint({...update,stage:'constructor'});
 assert.equal(h.ids.qovarkInlineAnalysisStatus.children[0].className,'fa-solid fa-spinner fa-spin');
 h.paint({...update,status:'completed',reportStatus:'final'});
 assert.equal(h.ids.qovarkInlineAnalysisStatus.children[0].className,'fa-solid fa-circle-check');
 h.paint({...update,status:'failed'});
 assert.equal(h.ids.qovarkInlineAnalysisStatus.children[0].className,'fa-solid fa-circle-exclamation');
});

}
