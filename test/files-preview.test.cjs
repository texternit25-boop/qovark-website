// Regression tests for the desktop Files preview: keep the open file highlighted on reselect,
// but reauthorize each stored preview request and discard responses after a lock or account change.
// Run with: node --test test/files-preview.test.cjs
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const { test } = require("node:test");
const html = fs.readFileSync(path.join(__dirname, "..", "qovark-workspace.html"), "utf8");
const part = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i + a.length); assert.ok(i >= 0 && j > i, "source markers not found: " + a); return html.slice(i, j); };

test("stored previews reauthorize, never reuse protected data, and discard stale responses", async () => {
  const code = part("  const qovarkPreviewCache = new Map();", "  async function qovarkFetchLocalPreview(");
  let fetches = 0, uid = "u1", secured = false, hold = null, entered = null;
  const ctx = vm.createContext({
    auth: { get currentUser() { return { uid, getIdToken: async () => uid }; } },
    PXXL_BASE: "https://api.example.invalid", texterSecurityPin: "", qovarkPinEpoch: 0,
    fetch: async (_url, options) => {
      fetches++;
      assert.equal(options.cache, "no-store", "no intermediary/browser cache");
      const authorized = options.headers.Authorization === "Bearer u1";
      const unlocked = !secured || options.headers["x-security-pin"] === "1234";
      const response = !authorized ? {ok:false,status:404,json:async()=>({error:"Not found"})}
        : !unlocked ? {ok:false,status:403,json:async()=>({error:"PIN required"})}
        : {ok:true,json:async()=>({kind:"text",text:"n"+fetches,pages:["p1"]})};
      if (hold) { entered(); await hold; }
      return response;
    },
    encodeURIComponent, Date, Error, Math, Number, String, Map, JSON
  });
  vm.runInContext(code, ctx);
  const get = (item, page) => vm.runInContext("qovarkFetchStoredPreview", ctx)(item, page);
  const a = {id:"a",size:"1 KB",status:"completed"};
  const first = await get(a); first.pages.push("modified");
  assert.equal((await get(a)).pages.length,1,"no mutable cached copy");
  await get(a,2); assert.equal(fetches,3,"each page/open is reauthorized");
  secured = true;
  await assert.rejects(get(a), /PIN required/, "a newly protected file is not reused");
  ctx.texterSecurityPin = "1234";
  await get({...a,is_secured:true}); await get({...a,is_secured:true});
  assert.equal(fetches,6,"protected opens also reauthorize");
  uid = "u2"; await assert.rejects(get(a), /Not found/, "another account cannot reuse the preview");
  uid = "u1";
  let release, started;
  hold = new Promise(resolve=>{release=resolve});
  const waiting = new Promise(resolve=>{entered=resolve});
  const pending = get(a); await waiting;
  ctx.texterSecurityPin = ""; ctx.qovarkPinEpoch++; release();
  await assert.rejects(pending,/Workspace access changed/,"a late response cannot survive relock");
  hold = null;
  await assert.rejects(get(a), /PIN required/, "relock requires fresh authorization");
  ctx.texterSecurityPin = "wrong";
  await assert.rejects(get(a), /PIN required/, "an incorrect PIN cannot reuse an unlocked preview");
  ctx.texterSecurityPin = "1234";
  let releaseSwitch, startedSwitch;
  hold = new Promise(resolve=>{releaseSwitch=resolve});
  const switchWaiting = new Promise(resolve=>{startedSwitch=resolve}); entered=startedSwitch;
  const switching = get(a); await switchWaiting; uid="u2"; releaseSwitch();
  await assert.rejects(switching,/Workspace access changed/,"a previous account's in-flight preview is discarded");
  assert.equal(vm.runInContext("qovarkPreviewCache.size",ctx),0,"no protected preview cache");
});

test("re-selecting the open file does not reload it; failed or different files still load", async () => {
  const code = part('  let qovarkViewerLoadingId="";', "  async function qovarkOpenFileViewerNow(");
  const box = { childElementCount: 0 };
  const ctx = vm.createContext({
    document: { getElementById: id => id === "viewerFileContent" ? box : null, querySelectorAll: () => [] },
    desktopFilePreviewPane: null, fileViewerPanel: null, fileViewerOverlay: null, String, Boolean,
    __opens: 0, __box: box, __ok: true, __gate: () => Promise.resolve()
  });
  vm.runInContext(`let activeViewedFile=null;let __desktop=true;const isDesktopWorkspace=()=>__desktop;${code}
    async function qovarkOpenFileViewerNow(item){__opens++;activeViewedFile=item;__box.childElementCount=0;await __gate();__box.childElementCount=__ok?1:0;}`, ctx);
  const open = item => vm.runInContext("openFileViewer", ctx)(item);
  const A = { id: "a", type: "file" }, B = { id: "b", type: "file" };
  let release; const gate = new Promise(r => { release = r; }); ctx.__gate = () => gate;
  const pending = open(A); assert.equal(ctx.__opens, 1);
  const again = open(A); assert.equal(ctx.__opens, 1, "clicking the file that is still loading does not restart it");
  release(); await Promise.all([pending, again]);
  const reselect = open({ ...A }); assert.equal(ctx.__opens, 1, "clicking the open file again does not reload it"); await reselect;
  box.childElementCount = 0; ctx.__gate = () => Promise.resolve();
  await open(A); assert.equal(ctx.__opens, 2, "a preview that failed can be retried");
  await open(B); assert.equal(ctx.__opens, 3, "a different file loads");
  vm.runInContext("__desktop=false", ctx);
  await open(B); assert.equal(ctx.__opens, 4, "the phone flow is unchanged and always loads");
});

test("the open file stays highlighted when the Files list is rebuilt", () => {
  const code = part("  function renderFiles(", "  function closeFileContext()");
  const node = () => ({ classList: { set: new Set(), add(c) { this.set.add(c); }, remove(c) { this.set.delete(c); }, contains(c) { return this.set.has(c); } },
    dataset: {}, style: {}, children: [], appendChild(n) { this.children.push(n); }, addEventListener() {}, innerHTML: "" });
  const files = [{ id: "d1", type: "file", name: "a.txt", parentId: null }, { id: "d2", type: "file", name: "b.txt", parentId: null }, { id: "f1", type: "folder", name: "Folder", parentId: null }];
  const ctx = vm.createContext({ document: { createElement: node }, File: class {}, String, Array, Boolean,
    escapeHTML: s => String(s), isCodeFileName: () => false, isImageFileItem: () => false, toggleDeepFileSelection() {} });
  vm.runInContext(`let myFilesData=${JSON.stringify(files)};let selectedFilesForDeepWork=[];let isSelectingFilesForDeepWork=false;let activeViewedFile={id:"d2"};let __desktop=true;const isDesktopWorkspace=()=>__desktop;${code}`, ctx);
  const render = id => { const c = node(); c.id = id; vm.runInContext("renderFiles", ctx)(c, null, ""); return c.children.map(n => n.dataset.fileId + ":" + n.classList.contains("preview-selected")).join(" "); };
  assert.equal(render("fileListContainer"), "f1:false d1:false d2:true", "only the open file is highlighted after a rebuild");
  assert.equal(render("folderFileList"), "f1:false d1:false d2:false", "the folder list is not part of the preview pane");
  vm.runInContext("__desktop=false", ctx);
  assert.equal(render("fileListContainer"), "f1:false d1:false d2:false", "phone layout is unchanged");
  vm.runInContext("__desktop=true;activeViewedFile=null", ctx);
  assert.equal(render("fileListContainer"), "f1:false d1:false d2:false", "nothing is highlighted when no file is open");
});
