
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
const document={getElementById:id=>root.byId(id),createElement:()=>new Element()}, window={};
 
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
    loadPxxlWorkspace:async()=>{}});
  const api = vm.runInContext(block + `
    ({update: updateDeepAnalysisProgressCard,connect:connectDeepAnalysisProgress,
       save:upsertStoredDeepAnalysisJob, cards:qovarkDeepAnalysisProgressCards,
       streams:qovarkDeepAnalysisProgressStreams})
  `,ctx);
  return { ...api, root, requestStarted, respond, get requests(){return requests},
    switchUser(uid,token=async()=>"fake"){auth.currentUser=uid?{uid,getIdToken:token}:null;listener(auth.currentUser);return auth.currentUser;} };
}

const record = {documentId:"old-doc",title:"private title",status:"queued",reportStatus:"draft"};
test("sign-out and identity change remove cards and preserve the next account's own saved entries", async()=>{
  const h=createHarness();h.switchUser("A");
  h.update(record,"private draft");
  h.save("B",{documentId:"b",title:"B report",status:"completed",reportStatus:"final"});
  assert.match(h.root.innerText,/private draft/);
  h.switchUser(null);
  assert.doesNotMatch(h.root.innerText,/private title|private draft/);
  h.switchUser("B");
  assert.match(h.root.innerText,/B report/);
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

