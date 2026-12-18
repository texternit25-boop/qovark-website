// Regression tests for the desktop Files preview: it must not reload when the same file is
// selected again, must keep the open file highlighted when the list is rebuilt by a workspace
// refresh, and must not re-download recent previews (never for protected files).
// Run with: node --test test/files-preview.test.cjs
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const { test } = require("node:test");
const html = fs.readFileSync(path.join(__dirname, "..", "qovark-workspace.html"), "utf8");
const part = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i + a.length); assert.ok(i >= 0 && j > i, "source markers not found: " + a); return html.slice(i, j); };

test("saved-file previews are cached per account, never for protected files, and stay bounded", async () => {
  const code = part("  const qovarkPreviewCache = new Map();", "  async function qovarkFetchLocalPreview(");
  let fetches = 0, uid = "u1";
  const ctx = vm.createContext({
    auth: { get currentUser() { return { uid, getIdToken: async () => "token" }; } },
    PXXL_BASE: "https://api.example.invalid", texterSecurityPin: "",
    fetch: async () => { fetches++; return { ok: true, json: async () => ({ kind: "text", text: "n" + fetches, pages: ["p1"] }) }; },
    encodeURIComponent, Date, Error, Math, Number, String, Map, JSON
  });
  vm.runInContext(code, ctx);
  const get = (item, page) => vm.runInContext("qovarkFetchStoredPreview", ctx)(item, page);
  const a = { id: "a", size: "1 KB", status: "completed" };
  const first = await get(a), second = await get(a);
  assert.equal(fetches, 1, "second open comes from the cache");
  assert.equal(JSON.stringify(second), JSON.stringify(first));
  first.text = "changed"; first.pages.push("extra");
  const third = await get(a);
  assert.equal(third.text, "n1", "changing a result never changes the cached copy");
  assert.equal(third.pages.length, 1, "nested data is copied too");
  third.pages.push("extra");
  assert.equal((await get(a)).pages.length, 1, "cache hits are copies as well");
  await get(a, 2); assert.equal(fetches, 2, "other pages are cached separately");
  await get({ ...a, is_secured: true }); await get({ ...a, is_secured: true });
  assert.equal(fetches, 4, "protected files are never cached");
  uid = "u2"; await get(a); assert.equal(fetches, 5, "another account never sees cached content"); uid = "u1";
  for (let i = 0; i < 9; i++) await get({ id: "x" + i, size: "1", status: "s" });
  const before = fetches; await get(a);
  assert.equal(fetches, before + 1, "the cache keeps at most 8 entries");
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
